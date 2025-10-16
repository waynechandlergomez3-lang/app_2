import {
    Image,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ActivityIndicator,
    Alert,
} from 'react-native';
import React from 'react';
import { apiFetch } from '../_lib/api';
import { useRouter } from 'expo-router';

const EditProfile = () => {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  // Form state
  const [firstName, setFirstName] = React.useState('');
  const [lastName, setLastName] = React.useState('');
  const [studentNo, setStudentNo] = React.useState('');
  const [contact, setContact] = React.useState('');
  const [department, setDepartment] = React.useState('');
  const [vehicleType, setVehicleType] = React.useState('');
  const [plateNo, setPlateNo] = React.useState('');

  React.useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        setLoading(true);
        const res = await apiFetch('/api/settings/profile');
        if (!mounted) return;
        const payload = res?.data ?? res;
        const userObj = payload?.user ? payload.user : payload;
        const ud = userObj?.userDetail || userObj?.user_detail || userObj?.user_details || userObj?.userDetails || {};

        setFirstName(ud?.firstname || '');
        setLastName(ud?.lastname || '');
        setStudentNo(ud?.student_no || ud?.id_number || '');
        setContact(ud?.contact_number || userObj?.contact_number || '');
        setDepartment(ud?.department || '');
        const vehicle = userObj?.vehicles?.[0] || userObj?.vehicles || [];
        setVehicleType(vehicle?.vehicle_type || ud?.vehicle_type || '');
        setPlateNo(vehicle?.plate_number || ud?.plate_number || '');
      } catch (e) {
        Alert.alert('Profile', 'Unable to load profile. Please sign in.');
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const onSave = async () => {
    setSaving(true);
    try {
      const body: any = {
        firstname: firstName,
        lastname: lastName,
        student_no: studentNo,
        contact_number: contact,
        department,
      };
      // Optional vehicle payload handled by separate endpoint in many backends; include minimal plate
      if (plateNo) body.plate_number = plateNo;

      await apiFetch('/api/settings/profile', { method: 'PUT', body: JSON.stringify(body) });
      Alert.alert('Profile', 'Profile saved');
      router.back();
    } catch (err:any) {
      const msg = (err && err.body && err.body.message) ? err.body.message : (err?.message || 'Save failed');
      Alert.alert('Save failed', String(msg));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View className="flex-1 justify-center items-center bg-white">
        <ActivityIndicator size="large" color="#C34C4D" />
      </View>
    );
  }

  return (
    <View className="flex-1 bg-[#F5F4F4]">
      <ScrollView contentContainerStyle={{ flexGrow: 1 }}>
        <View className="px-6 pt-10">
          {/* Back Button */}
          <TouchableOpacity className="mb-4" onPress={() => router.back()}>
            <Text className="text-[#C34C4D] text-lg font-bold">Back</Text>
          </TouchableOpacity>

          {/* Title */}
          <Text className="text-black text-3xl font-bold mb-6">Edit Information</Text>

          {/* Profile Image */}
          <View className="items-center mb-6">
            <Image
              source={require('../../assets/images/bulsu-logo.png')}
              style={{ width: 100, height: 100, borderRadius: 50, backgroundColor: '#fff' }}
            />
          </View>

          {/* Input Fields */}
          <View>
            <TextInput placeholder="First Name" placeholderTextColor="#999" style={inputStyle} value={firstName} onChangeText={setFirstName} />
            <TextInput placeholder="Last Name" placeholderTextColor="#999" style={inputStyle} value={lastName} onChangeText={setLastName} />
            <TextInput placeholder="Student Number" placeholderTextColor="#999" style={inputStyle} value={studentNo} onChangeText={setStudentNo} />
            <TextInput placeholder="Contact No." placeholderTextColor="#999" style={inputStyle} value={contact} onChangeText={setContact} />
            <TextInput placeholder="Select Department" placeholderTextColor="#999" style={inputStyle} value={department} onChangeText={setDepartment} />
            <TextInput placeholder="Select Vehicle Type" placeholderTextColor="#999" style={inputStyle} value={vehicleType} onChangeText={setVehicleType} />
            <TextInput placeholder="Plate No." placeholderTextColor="#999" style={inputStyle} value={plateNo} onChangeText={setPlateNo} />
          </View>

          {/* Action Buttons */}
          <View className="mt-8">
            <TouchableOpacity className="bg-[#C34C4D] rounded-lg py-3 items-center mb-4" onPress={onSave} disabled={saving}>
              <Text className="text-white font-bold">{saving ? 'Saving...' : 'Save'}</Text>
            </TouchableOpacity>
            <TouchableOpacity className="bg-[#F5F4F4] rounded-lg py-3 items-center border border-[#C34C4D]" onPress={() => router.back()}>
              <Text className="text-[#C34C4D] font-bold">Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </View>
  );
};

const inputStyle = {
  backgroundColor: 'white',
  borderRadius: 8,
  borderWidth: 1,
  borderColor: '#C9C9C9',
  paddingHorizontal: 16,
  paddingVertical: 16,
  color: 'black',
  marginBottom: 10,
};

export default EditProfile;