import { Link } from "expo-router";
import {
    Image,
    SafeAreaView,
    StatusBar,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

export default function SignUpScreen() {
  return (
    <SafeAreaView className="flex-1 bg-white px-6">
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      {/* Logo + Titles */}
      <View className="items-center mt-10">
        <Image
                  source={require("../../assets/images/bulsu-logo.png")}
                  className="w-32 h-32"
                  resizeMode="contain"
                />

        <Text className="mt-4 text-xl font-bold text-black text-center">
          Bulacan State University Parking Management System
        </Text>
        <Text className="mt-2 text-sm italic text-gray-500 text-center">
          Drive In. Park Smart. Move On.
        </Text>
      </View>

      {/* Form Fields */}
      <View className="mt-8 space-y-4">
        {/* Username */}
        <View>
          <Text className="text-sm text-gray-700 mb-1">Username</Text>
          <TextInput
            placeholder="Enter your username"
            placeholderTextColor="#9CA3AF"
            className="border-b border-gray-300 pb-2 text-base text-black"
          />
        </View>

        {/* Email */}
        <View>
          <Text className="text-sm text-gray-700 mb-1">Email</Text>
          <TextInput
            placeholder="Enter your email"
            placeholderTextColor="#9CA3AF"
            keyboardType="email-address"
            autoCapitalize="none"
            className="border-b border-gray-300 pb-2 text-base text-black"
          />
        </View>

        {/* Password */}
        <View>
          <Text className="text-sm text-gray-700 mb-1">Password</Text>
          <TextInput
            placeholder="Enter your password"
            placeholderTextColor="#9CA3AF"
            secureTextEntry
            autoCapitalize="none"
            className="border-b border-gray-300 pb-2 text-base text-black"
          />
        </View>

        {/* Sign Up Button */}
        <View>
          <Link href="/log-in module/studentinfo" asChild>
        <TouchableOpacity className="bg-bsu rounded-full py-3 items-center mt-4">
          <Text className="text-white text-base font-semibold">Sign Up</Text>
        </TouchableOpacity>
          </Link>
         </View>
        </View>

      {/* Divider */}
      <View className="flex-row items-center my-6">
        <View className="flex-1 h-px bg-gray-300" />
        <Text className="px-2 text-gray-500">Or sign up with</Text>
        <View className="flex-1 h-px bg-gray-300" />
      </View>

      {/* Social Sign-Up Buttons */}
      <View className="flex-row justify-between px-12">
        <TouchableOpacity className="border border-gray-300 rounded-full p-3">
          <Image
            source={require('../../assets/images/facebook.png')}
            className="w-6 h-6"
            resizeMode="contain"
          />
        </TouchableOpacity>
        <TouchableOpacity className="border border-gray-300 rounded-full p-3">
          <Image
            source={require('../../assets/images/google.png')}
            className="w-6 h-6"
            resizeMode="contain"
          />
        </TouchableOpacity>
        <TouchableOpacity className="border border-gray-300 rounded-full p-3">
          <Image
            source={require('../../assets/images/apple.png')}
            className="w-6 h-6"
            resizeMode="contain"
          />
        </TouchableOpacity>
      </View>
     
     


      <View className="flex-row justify-center mt-8">
  <Text className="text-sm text-gray-600 mr-1">
    Already have an account?
  </Text>
  <Link href="/log-in module/login" asChild>
    <TouchableOpacity>
      <Text className="text-blue-600 text-sm font-semibold">
        Sign In
      </Text>
    </TouchableOpacity>
  </Link>
</View>
    </SafeAreaView>
  );
}