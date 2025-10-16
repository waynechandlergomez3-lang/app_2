import { Ionicons } from '@expo/vector-icons';
import React, { useState, useRef, useEffect } from 'react';
import { Text, TextInput, TouchableOpacity, View, Alert, Linking, ScrollView } from 'react-native';
import { apiFetch } from '../_lib/api';
import { useRouter } from 'expo-router';

// Admin/Guard users will be loaded from the backend by role id

const Contact = () => {
  const [searchText, setSearchText] = useState('');
  const [foundContact, setFoundContact] = useState<any | null>(null);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<Array<any>>([]);
  const [adminUsers, setAdminUsers] = useState<any[]>([]);
  const [guardUsers, setGuardUsers] = useState<any[]>([]);
  const debounceRef = useRef<any>(null);

  const openDialer = (phone: string) => {
    const tel = `tel:${phone}`;
    Linking.canOpenURL(tel).then((supported) => {
      if (supported) Linking.openURL(tel);
      else Alert.alert('Call', `Cannot open dialer for ${phone}`);
    });
  };

  const openSms = (phone: string, body?: string) => {
    // normalize phone
    const normalized = (phone || '').replace(/[^+0-9]/g, '');
    if (!normalized) return Alert.alert('Message', 'No phone number available');
    // sms: scheme works on iOS/Android; include body if provided
    const encodedBody = body ? `?body=${encodeURIComponent(body)}` : '';
    const url = `sms:${normalized}${encodedBody}`;
    Linking.canOpenURL(url).then((supported) => {
      if (supported) Linking.openURL(url);
      else Alert.alert('Message', `Cannot open SMS composer for ${phone}`);
    });
  };

  const router = useRouter();

  const openChatWith = async (opts: { phone?: string; userId?: number; name?: string }) => {
    try {
      // Strict behavior: recipient must be a user account (userId). Do not rely on phone-based resolution.
      if (!opts.userId) {
        return Alert.alert('Chat', 'Cannot start in-app chat: selected contact does not have an associated user account.');
      }
      // create conversation via user_ids
      const payload: any = { user_ids: [opts.userId] };

      const res = await apiFetch('/api/conversations', { method: 'POST', body: JSON.stringify(payload) });
      // Response shapes vary; try a few common locations to find the conversation id
  // Debug: log conversation creation response
  try { console.log('[openChatWith] conversation create response ->', res); } catch(e) {}
  try { Alert.alert('Debug', `Conversation create response received`); } catch(e) {}
      const conv = res?.data ?? res;
      const convId = conv?.id ?? conv?.data?.id ?? conv?.conversation?.id ?? conv?.data?.conversation?.id ?? null;
      if (!convId) {
        console.warn('openChatWith: unexpected conversation response', res);
        return Alert.alert('Chat', 'Failed to start conversation');
      }

  // After conversation creation, send an initial greeting message so the recipient is set server-side
      const recipientName = opts.name || opts.phone || 'there';
      const greeting = `Hello, ${recipientName}`;

      try {
  // Use recipient_id (user id) exclusively
  const msgPayload: any = { body: greeting, recipient_id: opts.userId };

        await apiFetch(`/api/conversations/${convId}/message`, { method: 'POST', body: JSON.stringify(msgPayload) });
        if (opts.userId) {
          Alert.alert('Debug', `Stored recipient_id: ${opts.userId} and sent initial message`);
        } else {
          Alert.alert('Debug', `Sent initial message to ${opts.phone || 'recipient'}`);
        }
      } catch (e: any) {
        console.warn('Failed to send initial greeting', e);
        // still navigate to conversation so user can try manually
        Alert.alert('Warning', 'Failed to send initial greeting. You can still send messages in the chat.');
      }

      // Navigate to chat screen; include explicit recipient_id when we have a user id so chat can post messages with it immediately
      if (opts.userId) {
        router.push(`/main-home/chat/${convId}?recipient_id=${opts.userId}`);
      } else {
        router.push(`/main-home/chat/${convId}`);
      }
    } catch (e: any) {
      console.error('openChat error', e);
      Alert.alert('Chat failed', String(e?.message || e));
    }
  };

  const openViber = (phone: string) => {
    const normalized = phone.replace(/[^+0-9]/g, '');
    const encoded = encodeURIComponent(normalized);
    const url = `viber://chat?number=${encoded}`;
    Linking.canOpenURL(url).then((supported) => {
      if (supported) Linking.openURL(url);
      else Alert.alert('Viber', 'Viber is not installed on this device');
    });
  };

  // Load Admin (role_id = 6) and Guard (role_id = 7) users
  const loadAdminGuard = async () => {
    try {
      const adminsResp = await apiFetch('/api/users/role/6');
      const guardsResp = await apiFetch('/api/users/role/7');
      const admins = adminsResp?.data ?? adminsResp ?? [];
      const guards = guardsResp?.data ?? guardsResp ?? [];
      setAdminUsers(Array.isArray(admins) ? admins : []);
      setGuardUsers(Array.isArray(guards) ? guards : []);
    } catch (e) {
      console.warn('Failed to load admin/guard users', e);
      const errObj: any = e as any;
      const status = errObj?.status ?? null;
      // If unauthorized, prompt the user to log in
      if (status === 401) {
        Alert.alert(
          'Authentication required',
          'Please log in to load Admin and Guard contacts.',
          [
            { text: 'Login', onPress: () => router.push('/login') },
            { text: 'Cancel', style: 'cancel' }
          ]
        );
      } else {
        // Surface the error to the user for debugging
        try {
          const body = errObj?.body ?? errObj?.message ?? JSON.stringify(errObj);
          Alert.alert('Load error', `Failed to load Admin/Guard users: ${status ?? 'unknown'} - ${typeof body === 'string' ? body : JSON.stringify(body)}`);
        } catch (ee) {}
      }
      setAdminUsers([]);
      setGuardUsers([]);
    }
  };

  // Load admin/guard on mount
  useEffect(() => {
    loadAdminGuard();
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const searchByPlate = async () => {
    const plate = (searchText || '').trim();
    if (!plate) return Alert.alert('Search', 'Please enter a plate number');
    setSearching(true);
    setFoundContact(null);
    try {
      // Prefer dedicated lookup endpoint for exact match
      try {
        const resp = await apiFetch(`/api/vehicles/lookup-by-plate/${encodeURIComponent(plate)}`);
        const v = resp?.data ?? resp ?? null;
        if (v) {
          // vehicle contains user and userDetails via controller eager loads
          const phone = v.user?.userDetail?.contact_number || v.user?.user_detail?.contact_number || v.user?.contact_number || v.owner_contact || v.contact_number || null;
          setFoundContact({ phone, vehicle: v, user: v.user ?? null });
          return;
        }
      } catch (err) {
        // continue to fallbacks
      }

      // Fallback 1: partial search endpoint
      try {
        const searchResp = await apiFetch(`/api/vehicles/search?q=${encodeURIComponent(plate)}`);
        const matches = searchResp?.data ?? searchResp ?? [];
        if (Array.isArray(matches) && matches.length > 0) {
          const pick = matches.find((x: any) => String((x.plate_number || x.plate || '')).trim().toLowerCase() === plate.toLowerCase()) || matches[0];
          const phone = pick.user?.userDetail?.contact_number || pick.user?.user_detail?.contact_number || pick.user?.contact_number || pick.owner_contact || pick.contact_number || null;
          setFoundContact({ phone, vehicle: pick, user: pick.user ?? null });
          return;
        }
      } catch (e) {
        // ignore
      }

      // Fallback 2: load users-with-vehicles and find client-side
      try {
        const uwv = await apiFetch('/api/users-with-vehicles');
        const users = uwv?.data ?? uwv ?? [];
        if (Array.isArray(users) && users.length > 0) {
          for (const u of users) {
            if (Array.isArray(u.vehicles)) {
              const found = u.vehicles.find((vv: any) => String((vv.plate_number || vv.plate || '')).trim().toLowerCase() === plate.toLowerCase());
              if (found) {
                const phone = u.userDetail?.contact_number || u.user_detail?.contact_number || u.contact_number || null;
                setFoundContact({ phone, vehicle: found, user: u });
                return;
              }
            }
          }
        }
      } catch (e) {
        // ignore
      }

      Alert.alert('Not found', 'No vehicle or owner found for that plate');
    } catch (e: any) {
      Alert.alert('Search failed', String(e?.message || e));
    } finally {
      setSearching(false);
    }
  };

  // Fetch autocomplete suggestions (debounced)
  const fetchSuggestions = async (q: string) => {
    if (!q || q.trim().length < 2) { setSuggestions([]); return; }
    try {
      const resp = await apiFetch(`/api/vehicles/search?q=${encodeURIComponent(q)}`);
      const matches = resp?.data ?? resp ?? [];
      setSuggestions(Array.isArray(matches) ? matches : []);
    } catch (e) {
      // ignore suggestions errors
      setSuggestions([]);
    }
  };

  // Debounced handler for input changes
  const onChangeSearch = (text: string) => {
    setSearchText(text);
    setFoundContact(null);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(text), 300);
  };

  // pick a suggestion
  const pickSuggestion = (item: any) => {
    const plate = item.plate_number || item.plate || '';
    const phone = item.user?.userDetail?.contact_number || item.user?.user_detail?.contact_number || item.user?.contact_number || item.owner_contact || item.contact_number || null;
    setFoundContact({ phone, vehicle: item, user: item.user ?? null });
    setSearchText(plate);
    setSuggestions([]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: '#F5F4F4' }}>
      <View style={{ backgroundColor: '#D32F2F', height: 140 }} />
      <Text style={{ color: 'white', fontSize: 24, fontWeight: '700', textAlign: 'center', marginTop: -48 }}>Contact the Driver</Text>

      <View style={{ padding: 16, marginTop: 12 }}>
        <View style={{ backgroundColor: '#fff', borderColor: '#CFCFCF', borderWidth: 1, borderRadius: 8, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12 }}>
          <Ionicons name="search" size={20} color="#999" style={{ marginRight: 8 }} />
          <TextInput
            placeholder="Search for car plate no."
            style={{ flex: 1, color: '#000' }}
            value={searchText}
            onChangeText={setSearchText}
            placeholderTextColor="#999"
            autoCapitalize="characters"
          />
          {searchText.length > 0 && (
            <TouchableOpacity onPress={() => setSearchText('')} style={{ padding: 6 }}>
              <Ionicons name="close" size={18} color="#999" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity onPress={searchByPlate} style={{ backgroundColor: '#C34C4D', padding: 12, borderRadius: 8, marginTop: 12 }}>
          <Text style={{ color: 'white', textAlign: 'center' }}>{searching ? 'Searching...' : 'Find by plate'}</Text>
        </TouchableOpacity>

        <View style={{ marginTop: 16 }}>
          {foundContact ? (
            <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8 }}>
              <Text style={{ fontWeight: '700' }}>Contact</Text>
              <Text>Phone: {foundContact.phone || 'Not available'}</Text>
              {foundContact.user ? <Text>Name: {foundContact.user.name || foundContact.user.username}</Text> : null}
              {foundContact.vehicle ? <Text>Plate: {foundContact.vehicle.plate_number || foundContact.vehicle.plate}</Text> : null}
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <TouchableOpacity onPress={() => (foundContact.phone ? openDialer(foundContact.phone) : Alert.alert('Call', 'No phone available'))} style={{ backgroundColor: '#06b', padding: 10, borderRadius: 20, marginRight: 8, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                  <Ionicons name="call" size={20} color="white" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => (foundContact.user?.id ? openChatWith({ userId: foundContact.user.id, name: foundContact.user?.name || foundContact.vehicle?.owner_name }) : Alert.alert('Message', 'Selected contact has no user account for in-app chat'))} style={{ backgroundColor: '#388e3c', padding: 10, borderRadius: 20, marginRight: 8, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                  <Ionicons name="chatbubble" size={18} color="white" />
                </TouchableOpacity>
                <TouchableOpacity onPress={() => (foundContact.phone ? openViber(foundContact.phone) : Alert.alert('Viber', 'No phone available'))} style={{ backgroundColor: '#5633ff', padding: 10, borderRadius: 20, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                  <Ionicons name="chatbox" size={18} color="white" />
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <Text style={{ color: '#666' }}>No contact selected</Text>
          )}
        </View>

        <View style={{ marginTop: 18 }}>
          <Text style={{ fontWeight: '700', marginBottom: 8 }}>Admin</Text>
          <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8 }}>
            {adminUsers.length === 0 ? <Text style={{ color: '#666' }}>No admins configured</Text> : adminUsers.map((u: any) => (
              <View key={u.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <View>
                  <Text style={{ fontWeight: '600' }}>{u.name}</Text>
                  <Text>{u.contact_number || u.email}</Text>
                </View>
                <View style={{ flexDirection: 'row' }}>
                  <TouchableOpacity onPress={() => (u.contact_number ? openDialer(u.contact_number) : Alert.alert('Call', 'No phone available'))} style={{ padding: 10, backgroundColor: '#06b', borderRadius: 20, marginRight: 8, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                    <Ionicons name="call" size={20} color="white" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => (u.id ? openChatWith({ userId: u.id, name: u.name }) : Alert.alert('Message', 'No user id'))} style={{ padding: 10, backgroundColor: '#388e3c', borderRadius: 20, marginRight: 8, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                    <Ionicons name="chatbubble" size={18} color="white" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>

          <Text style={{ fontWeight: '700', marginTop: 12, marginBottom: 8 }}>Guard</Text>
          <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8 }}>
            {guardUsers.length === 0 ? <Text style={{ color: '#666' }}>No guards configured</Text> : guardUsers.map((u: any) => (
              <View key={u.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <View>
                  <Text style={{ fontWeight: '600' }}>{u.name}</Text>
                  <Text>{u.contact_number || u.email}</Text>
                </View>
                <View style={{ flexDirection: 'row' }}>
                  <TouchableOpacity onPress={() => (u.contact_number ? openDialer(u.contact_number) : Alert.alert('Call', 'No phone available'))} style={{ padding: 10, backgroundColor: '#06b', borderRadius: 20, marginRight: 8, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                    <Ionicons name="call" size={20} color="white" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={() => (u.id ? openChatWith({ userId: u.id, name: u.name }) : Alert.alert('Message', 'No user id'))} style={{ padding: 10, backgroundColor: '#388e3c', borderRadius: 20, marginRight: 8, width: 40, height: 40, justifyContent: 'center', alignItems: 'center' }}>
                    <Ionicons name="chatbubble" size={18} color="white" />
                  </TouchableOpacity>
                </View>
              </View>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
};

export default Contact;