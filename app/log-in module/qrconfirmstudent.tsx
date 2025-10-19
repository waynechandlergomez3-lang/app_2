import { useRouter } from 'expo-router';
import { Image, Text, TouchableOpacity, View } from 'react-native';

export default function QrGeneratedScreen() {
  const router = useRouter();

  return (
    <View className="flex-1 items-center justify-center bg-white px-6">
      {/* BulSU Logo */}
      <Image
        source={require('../../assets/images/bulsu-logo.png')} // adjust path as needed
        className="w-24 h-24 mb-6"
        resizeMode="contain"
      />

      {/* Heading */}
      <Text className="text-2xl font-bold text-center text-black mb-4">
        QR Code Generated!
      </Text>

      {/* QR Code */}
      <Image
        source={require('../../assets/images/qr-code.png')} // replace with your QR image
        className="w-64 h-64 mb-6"
        resizeMode="contain"
      />

      {/* Caption */}
      <Text className="text-base text-gray-600 text-center mb-10">
        Start using it for hassle-free entry.
      </Text>

      {/* Continue Button */}
      <TouchableOpacity
        className="bg-red-600 rounded-full py-3 px-8"
        onPress={() => router.push('/main-home/home')} // adjust route as needed
      >
        <Text className="text-white font-semibold text-base">CONTINUE</Text>
      </TouchableOpacity>
    </View>
  );
}