import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

export default function UploadIdScreen() {
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);

  // pick a document (PDF, DOC, images, etc.)
  const pickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: false,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        setFileName(result.assets[0].name ?? 'Selected file');
        setImageUri(null);
      }
    } catch {
      Alert.alert('Error', 'Could not open file picker.');
    }
  };

  // take a photo with camera
  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      return Alert.alert(
        'Permission needed',
        'We need camera access to take your photo.'
      );
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [4, 3],
      quality: 0.8,
    });

    if (!result.canceled && result.assets?.length) {
      setImageUri(result.assets[0].uri);
      setFileName(null);
    }
  };

  const continueTapped = () => {
    console.log('Continue tapped');
    // handle upload or form submission
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Heading */}
        <Text style={styles.title}>Upload a photo of your OR/CR</Text>
        <Text style={styles.subtitle}>
          Regulations require you to upload a student identity card. Don’t worry,
          your data will stay safe and private.
        </Text>

        {/* File Select Area */}
        <TouchableOpacity style={styles.uploadBox} onPress={pickFile}>
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.uploadImage}
              resizeMode="contain"
            />
          ) : fileName ? (
            <Text
              style={styles.fileName}
              numberOfLines={1}
              ellipsizeMode="middle"
            >
              {fileName}
            </Text>
          ) : (
            <>
              <Text style={styles.uploadIcon}>📁</Text>
              <Text style={styles.uploadText}>Select file</Text>
            </>
          )}
        </TouchableOpacity>

        {/* OR separator */}
        <View style={styles.orRow}>
          <View style={styles.line} />
          <Text style={styles.orText}>or</Text>
          <View style={styles.line} />
        </View>

        {/* Take a Photo */}
        <TouchableOpacity style={styles.cameraBtn} onPress={takePhoto}>
      <Text style={styles.cameraBtnText}>📸 Take a Photo</Text>
    </TouchableOpacity>

      </ScrollView>

      {/* Continue Button */}
      <TouchableOpacity
      style={styles.continueBtn}
      onPress={() => router.push("/log-in module/qrconfirmstudent")}
    >
      <Text style={styles.continueText}>CONTINUE</Text>
    </TouchableOpacity>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },
  scroll: { padding: 16, paddingTop: 100, paddingBottom: 80 },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
    textAlign: 'center',
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 14,
    color: '#555',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  uploadBox: {
    height: 150,
    borderWidth: 2,
    borderColor: '#ccc',
    borderStyle: 'dashed',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    width: '100%',
    paddingHorizontal: 8,
  },
  uploadImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  uploadIcon: { fontSize: 32, marginBottom: 8 },
  uploadText: { fontSize: 16, color: '#555' },
  fileName: {
    fontSize: 16,
    color: '#333',
    textAlign: 'center',
    width: '100%',
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 16,
  },
  line: { flex: 1, height: 1, backgroundColor: '#ccc' },
  orText: { marginHorizontal: 8, color: '#555', fontSize: 14 },
  cameraBtn: {
    backgroundColor: '#FFD1DC',
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
    marginBottom: 24,
  },
  cameraBtnText: { fontSize: 16, color: '#000' },
  continueBtn: {
    position: 'absolute',
    bottom: 250,
    left: 16,
    right: 16,
    backgroundColor: '#C34C4D',
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  continueText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});