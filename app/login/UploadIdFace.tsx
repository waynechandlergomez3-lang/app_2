import { useRouter } from 'expo-router';
import React, { useState, useRef } from 'react';
import { SafeAreaView, StatusBar, Text, TouchableOpacity, View, Image, Alert } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as ImageManipulator from 'expo-image-manipulator';
import FaceWebView from './FaceWebView';
import { setSignup, getSignup } from '../_lib/signupStore';

export default function UploadIdFace() {
  const router = useRouter();
  const [idUri, setIdUri] = useState<string | null>(getSignup().id_path ?? null);
  const [selfieUri, setSelfieUri] = useState<string | null>(getSignup().selfie_path ?? null);
  const [webVisible, setWebVisible] = useState(false);
  const [idBase64, setIdBase64] = useState<string | null>(null);
  const [selfieBase64, setSelfieBase64] = useState<string | null>(null);
  const [selfieTooLarge, setSelfieTooLarge] = useState<boolean>(false);
  const faceCallbackRef = useRef<any>(null);

  const pickImage = async (mode: 'id' | 'selfie') => {
    // Only allow picking for ID images. Selfies must be captured via camera for liveness.
    if (mode === 'selfie') {
      Alert.alert('Selfie must be taken', 'Please capture the selfie using the Take selfie button.');
      return;
    }

    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.8,
        allowsEditing: false,
      });
      // result shape: { canceled, assets } or legacy { cancelled, uri }
      if (res && (res as any).canceled) return;
      const asset = (res as any).assets ? (res as any).assets[0] : (res as any);
      if (!asset) return;
      const uri: string = asset.uri || asset.uri;

      // For ID images we store the uri and defer heavy processing until streaming
      setIdUri(uri);
      setSignup({ id_path: uri, id_name: (asset.fileName as string) || 'id-photo' });
    } catch (e) {
      console.warn('[UploadIdFace] pickImage failed', e);
      Alert.alert('Error', 'Failed to pick image.');
    }
  };

  // Try to compress/resize an image repeatedly until it's under maxBytes or we hit limits.
  const compressResizeUntil = async (sourceUri: string, maxBytes = 2.5 * 1024 * 1024) => {
    try {
      let uri = sourceUri;
      // quick check
      const info0 = await FileSystem.getInfoAsync(uri).catch(()=>null);
      if (info0 && (info0 as any).size && (info0 as any).size <= maxBytes) return uri;

      // start with width 800, quality 0.7 and progressively reduce
      let width = 800;
      let quality = 0.7;
      for (let i = 0; i < 4; i++) {
        try {
          const manip = await ImageManipulator.manipulateAsync(uri, [{ resize: { width } }], { compress: quality, format: ImageManipulator.SaveFormat.JPEG });
          uri = manip?.uri || uri;
          const info = await FileSystem.getInfoAsync(uri).catch(()=>null);
          const size = info && (info as any).size ? (info as any).size : Infinity;
          if (size <= maxBytes) return uri;
          // lower targets for next pass
          width = Math.max(480, Math.floor(width * 0.7));
          quality = Math.max(0.45, quality - 0.15);
        } catch (e) {
          console.warn('[UploadIdFace] compressResize attempt failed', e);
          break;
        }
      }
      return uri;
    } catch (e) {
      console.warn('[UploadIdFace] compressResizeUntil failed', e);
      return sourceUri;
    }
  };

  const takePhoto = async (mode: 'id' | 'selfie') => {
    try {
      const res = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        quality: 0.9,
        allowsEditing: false,
      });
      if (res && (res as any).canceled) return;
      const asset = (res as any).assets ? (res as any).assets[0] : (res as any);
      if (!asset) return;
      const uri: string = asset.uri || asset.uri;

      if (mode === 'id') {
        setIdUri(uri);
        setSignup({ id_path: uri, id_name: (asset.fileName as string) || 'id-photo' });
        return;
      }

      // Selfie: attempt to immediately resize/compress to avoid "too large"
      try {
        const finalUri = await compressResizeUntil(uri, 2.5 * 1024 * 1024);
        setSelfieUri(finalUri);
        setSignup({ selfie_path: finalUri });

        try {
          const info = await FileSystem.getInfoAsync(finalUri).catch(() => null);
          const fileTooBig = info && (info as any).size && (info as any).size > 3 * 1024 * 1024;
          if (fileTooBig) {
            setSelfieTooLarge(true);
            Alert.alert('Selfie still too large', 'The selfie remained too large after compression. Please retake at a lower resolution.');
          } else {
            setSelfieTooLarge(false);
          }
        } catch (e) {
          console.warn('[UploadIdFace] selfie final info check failed', e);
          setSelfieTooLarge(false);
        }
      } catch (manipErr) {
        // Manipulator failed or missing: fall back to original uri and check size
        setSelfieUri(uri);
        setSignup({ selfie_path: uri });
        try {
          const info = await FileSystem.getInfoAsync(uri).catch(() => null);
          const fileTooBig = info && (info as any).size && (info as any).size > 3 * 1024 * 1024;
          if (fileTooBig) {
            setSelfieTooLarge(true);
            Alert.alert('Selfie too large', 'The captured selfie is too large to process on this device. Please retake the selfie at a lower resolution or use a different device.');
          } else {
            setSelfieTooLarge(false);
          }
        } catch (e) {
          console.warn('[UploadIdFace] selfie fallback checks failed', e);
        }
      }
    } catch (e) {
      console.warn('[UploadIdFace] takePhoto failed', e);
      Alert.alert('Error', 'Failed to take photo.');
    }
  };

  const continueNext = async () => {
    if (!idUri || !selfieUri) return Alert.alert('Missing images', 'Please provide both ID image and a selfie.');
    if (selfieTooLarge) return Alert.alert('Selfie too large', 'The selfie is too large to process on this device. Please retake the selfie at a lower resolution.');
    // Try a native fast-pass using expo-face-detector. If both images contain faces
    // we can skip starting the heavier WebView comparator and mark verification passed.
    try {
      const tryNative = async (uri: string) => {
        try {
          // Dynamic import so missing native module (Expo Go) won't crash the app bundle
          // Note: expo-face-detector API shape varies; try common call forms.
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const FD = await import('expo-face-detector');
          if (!FD) return null;
          const opts = {
            mode: FD.Constants?.Mode?.fast || FD.Constants?.Mode || (FD as any).Mode || 'fast',
            detectLandmarks: FD.Constants?.Landmarks?.none ?? FD.Constants?.Landmarks ?? (FD as any).Landmarks ?? 'none',
            runClassifications: FD.Constants?.Classifications?.none ?? FD.Constants?.Classifications ?? (FD as any).Classifications ?? 'none'
          };
          // try modern call shape: detectFacesAsync({ uri }, options)
          try {
            // @ts-ignore
            const r = await (FD.detectFacesAsync ? FD.detectFacesAsync({ uri }, opts) : FD.detectFacesAsync(uri, opts));
            const faces = r && (r.faces || r);
            if (Array.isArray(faces)) return faces.length > 0;
            return !!faces;
          } catch (e) {
            // fallback: some SDK versions expect the bare uri string
            try {
              // @ts-ignore
              const r2 = await (FD.detectFacesAsync ? FD.detectFacesAsync(uri, opts) : FD.detectFacesAsync({ uri }, opts));
              const faces2 = r2 && (r2.faces || r2);
              if (Array.isArray(faces2)) return faces2.length > 0;
              return !!faces2;
            } catch (e2) {
              console.warn('[UploadIdFace] native face detect failed (both call shapes)', e2);
              return null;
            }
          }
        } catch (err) {
          // Dynamic import failed or module not available (Expo Go). Return null to fall back to WebView.
          console.warn('[UploadIdFace] expo-face-detector import failed or unavailable', err);
          return null;
        }
      };

      const [idHasFace, selfieHasFace] = await Promise.all([tryNative(idUri), tryNative(selfieUri)]);
      // If both returned true, we can fast-pass. If either returned null (module missing) or false, fall back to WebView.
      if (idHasFace === true && selfieHasFace === true) {
        // mark verified and continue to next screen without initiating WebView
        setSignup({ face_score: 0.9, face_verified: true });
        setIdBase64(null);
        setSelfieBase64(null);
        Alert.alert('Face present', 'Native face detection succeeded for both images. Proceeding.', [{ text: 'OK', onPress: () => router.push({ pathname: '/login/UploadOrCr' } as any) }]);
        return;
      }
    } catch (e) {
      console.warn('[UploadIdFace] native fast-pass failed', e);
      // continue to WebView path below
    }

    // open webview and stream images sequentially to avoid holding both base64 in memory
    setWebVisible(true);
    setTimeout(async () => {
      try {
        // New approach: avoid base64 in RN memory by copying each chosen file into cache and
        // passing file:// URIs to the WebView. This keeps memory usage low because we don't
        // allocate huge base64 strings in JS.
        const makeCacheCopy = async (sourceUri: string, prefix: string) => {
          try {
            // If it's already a file:// URI pointing inside cache, just reuse
            const cacheDir = FileSystem.cacheDirectory || (FileSystem.documentDirectory || '') + 'cache/';
            const ext = sourceUri && sourceUri.toLowerCase().endsWith('.png') ? '.png' : '.jpg';
            const dest = `${cacheDir}${prefix}-${Date.now()}${ext}`;
            try {
              // Try to resize/compress the image first to reduce memory and file size.
              // This uses expo-image-manipulator and will produce a smaller image URI we can copy from.
              try {
                const manip = await ImageManipulator.manipulateAsync(sourceUri, [{ resize: { width: 800 } }], { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG });
                const srcToCopy = manip?.uri || sourceUri;
                await FileSystem.copyAsync({ from: srcToCopy, to: dest });
                return dest;
              } catch (manipErr) {
                // If manipulation fails (native module missing or other), fall back to direct copy
                // attempt to copy; on Android content:// URIs this will copy into cache
                await FileSystem.copyAsync({ from: sourceUri, to: dest });
                return dest;
              }
            } catch (copyErr) {
              // fallback: if copy fails, try returning original URI (WebView may handle file://)
              console.warn('[UploadIdFace] copyAsync failed, falling back to original uri', copyErr);
              return sourceUri;
            }
          } catch (e) {
            console.warn('[UploadIdFace] makeCacheCopy failed', e);
            return sourceUri;
          }
        };

        // copy id to cache and post a URI message
        if (idUri) {
          const idCache = await makeCacheCopy(idUri as string, 'faceid');
          // write a small persistent trace so if the app crashes we can inspect last state
          try {
            const trace = { ts: Date.now(), step: 'posted_id', idCache, selfieUri: selfieUri || null };
            await FileSystem.writeAsStringAsync(`${FileSystem.cacheDirectory}face_upload_trace.json`, JSON.stringify(trace), { encoding: FileSystem.EncodingType.UTF8 }).catch(()=>{});
          } catch(e){ console.warn('[UploadIdFace] write trace failed', e); }
          try {
            const info = await FileSystem.getInfoAsync(idCache).catch(() => null);
            if (info && (info as any).size && (info as any).size > 6 * 1024 * 1024) {
              Alert.alert('Image too large', 'ID image appears too large to process. Please use a smaller image.');
              setWebVisible(false);
              return;
            }
          } catch (e) { /* ignore */ }
          try {
            console.warn('[UploadIdFace] posting id uri to webview', idCache);
            // @ts-ignore
            faceCallbackRef.current?.postMessage?.(JSON.stringify({ type: 'setIdUri', uri: idCache }));
          } catch (e) {
            console.warn('[UploadIdFace] postMessage failed for idUri', e);
            Alert.alert('Error', 'Failed to send ID image to comparator');
            setWebVisible(false);
            return;
          }
        }

        await new Promise(r => setTimeout(r, 350));

        if (selfieUri) {
          const selfieCache = await makeCacheCopy(selfieUri as string, 'faceselfie');
          try {
            const info2 = await FileSystem.getInfoAsync(selfieCache).catch(() => null);
            if (info2 && (info2 as any).size && (info2 as any).size > 6 * 1024 * 1024) {
              Alert.alert('Image too large', 'Selfie image appears too large to process. Please retake at lower resolution.');
              setWebVisible(false);
              return;
            }
          } catch (e) { /* ignore */ }
          try {
            // update trace to note selfie posted
            try { const trace2 = { ts: Date.now(), step: 'posted_selfie', idCache: null, selfieCache }; await FileSystem.writeAsStringAsync(`${FileSystem.cacheDirectory}face_upload_trace.json`, JSON.stringify(trace2), { encoding: FileSystem.EncodingType.UTF8 }).catch(()=>{}); } catch(e){}
            console.warn('[UploadIdFace] posting selfie uri to webview', selfieCache);
            // @ts-ignore
            faceCallbackRef.current?.postMessage?.(JSON.stringify({ type: 'setSelfieUri', uri: selfieCache }));
          } catch (e) {
            console.warn('[UploadIdFace] postMessage failed for selfieUri', e);
            Alert.alert('Error', 'Failed to send selfie image to comparator');
            setWebVisible(false);
            return;
          }
        }
      } catch (e) {
        console.warn('failed to stream images to webview', e);
        Alert.alert('Error', 'Failed to stream images. Please try again.');
      }
    }, 350);
  };

  const handleFaceResult = (res: any) => {
    // close the modal first
    setWebVisible(false);
    if (res && res.error) {
      Alert.alert('Face check failed', res.error);
      return router.push({ pathname: '/login/UploadOrCr' } as any);
    }
    // Expect presence-only result: { idPresent: boolean, selfiePresent: boolean }
    const idPresent = !!res?.idPresent;
    const selfiePresent = !!res?.selfiePresent;
    if (!idPresent) {
      Alert.alert('No face detected', 'No face was found in the ID image. Please provide a clear photo of the ID.');
      return;
    }
    if (!selfiePresent) {
      Alert.alert('No face detected', 'No face was found in the selfie. Please retake the selfie.');
      return;
    }
    // both present: mark verified and continue
    setSignup({ face_score: 0.9, face_verified: true });
    // clear base64 blobs to free memory
    setIdBase64(null);
    setSelfieBase64(null);
    Alert.alert('Face present', 'Faces detected in both images. Proceeding.', [{ text: 'OK', onPress: () => router.push({ pathname: '/login/UploadOrCr' } as any) }]);
  };

  return (
    <SafeAreaView className="flex-1 bg-white px-6">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
      <Text className="text-2xl font-bold mt-8">Upload ID</Text>
      <View className="mt-4">
        <Text>Please provide a clear photo of your ID and a selfie.</Text>
        <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
          <TouchableOpacity className="bg-gray-200 rounded p-3" onPress={() => pickImage('id')}>
            <Text>Pick ID</Text>
          </TouchableOpacity>
          <TouchableOpacity className="bg-gray-200 rounded p-3" onPress={() => takePhoto('id')}>
            <Text>Take ID</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
          {/* Selfie must be taken live via camera to ensure liveness */}
          <TouchableOpacity className="bg-gray-200 rounded p-3" onPress={() => takePhoto('selfie')}>
            <Text>Take selfie</Text>
          </TouchableOpacity>
        </View>

        {idUri ? (
          <View style={{ marginTop: 12, width: 120, height: 80 }}>
            <Image source={{ uri: idUri }} style={{ width: 120, height: 80 }} />
          </View>
        ) : null}
        {selfieUri ? (
          <View style={{ marginTop: 12, width: 120, height: 120 }}>
            <Image source={{ uri: selfieUri }} style={{ width: 120, height: 120 }} />
          </View>
        ) : null}

        <View style={{ marginTop: 16 }}>
          <TouchableOpacity className="bg-bsu rounded-full py-3 items-center" onPress={continueNext}>
            <Text className="text-white">Continue</Text>
          </TouchableOpacity>
        </View>
        <View style={{ marginTop: 12 }}>
          <TouchableOpacity className="bg-gray-100 rounded py-2 items-center" onPress={async () => {
            try {
              const parts: string[] = [];
              if (idUri) {
                const info = await FileSystem.getInfoAsync(idUri).catch(()=>null);
                parts.push(`ID: ${idUri}\nsize:${(info && (info as any).size)?(info as any).size:'unknown'}`);
              } else parts.push('ID: missing');
              if (selfieUri) {
                const info2 = await FileSystem.getInfoAsync(selfieUri).catch(()=>null);
                parts.push(`Selfie: ${selfieUri}\nsize:${(info2 && (info2 as any).size)?(info2 as any).size:'unknown'}`);
              } else parts.push('Selfie: missing');
              try {
                const tracePath = `${FileSystem.cacheDirectory}face_upload_trace.json`;
                const tinfo = await FileSystem.getInfoAsync(tracePath).catch(()=>({ exists: false }));
                if (tinfo && (tinfo as any).exists) {
                  const txt = await FileSystem.readAsStringAsync(tracePath).catch(()=>null);
                  parts.push(`trace:\n${txt?.slice(0,2000)}`);
                } else {
                  parts.push('trace: missing');
                }
              } catch(e){ parts.push('trace: read failed'); }
              Alert.alert('Debug info', parts.join('\n\n'));
            } catch (e:any) { Alert.alert('Debug failed', String(e?.message || e)); }
          }}>
            <Text style={{ color: '#333' }}>Show debug info</Text>
          </TouchableOpacity>
        </View>
      </View>
      <FaceWebView visible={webVisible} idDataUri={idBase64 || ''} selfieDataUri={selfieBase64 || ''} onResult={handleFaceResult} onClose={()=>setWebVisible(false)} onMountRef={(r)=>{ faceCallbackRef.current = r; }} />
    </SafeAreaView>
  );
}
