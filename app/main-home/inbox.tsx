import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, FlatList } from 'react-native';
import { apiFetch } from '../_lib/api';
import { useRouter } from 'expo-router';

const Inbox = () => {
  const [conversations, setConversations] = useState<any[]>([]);
  const router = useRouter();

  const load = async () => {
    try {
      // request more items so inbox shows all recent conversations
      const res = await apiFetch('/api/conversations?per_page=200');
      const payload = res?.data?.data || res?.data || res;
      const items = payload.data || payload || [];
      setConversations(items);
    } catch (e) {
      console.error('failed to load conversations', e);
    }
  };

  useEffect(() => { load(); }, []);

  const openConv = (conv: any) => {
    // If backend returns recipient info, include it; otherwise open the conversation normally
    const other = (conv.users || []).find((u: any) => u.id !== undefined && String(u.id) !== String(conv.current_user_id));
    if (other && other.id) router.push(`/main-home/chat/${conv.id}?recipient_id=${other.id}`);
    else router.push(`/main-home/chat/${conv.id}`);
  };

  return (
    <View style={{ flex: 1, padding: 12 }}>
      <Text style={{ fontSize: 20, fontWeight: '700', marginBottom: 12 }}>Conversations</Text>
      <FlatList
        data={conversations}
        keyExtractor={(i) => String(i.id)}
        renderItem={({ item }) => (
          <TouchableOpacity onPress={() => openConv(item)} style={{ padding: 12, backgroundColor: '#fff', marginBottom: 8, borderRadius: 8 }}>
            <Text style={{ fontWeight: '600' }}>{item.title || `Conversation #${item.id}`}</Text>
            <Text style={{ color: '#666', fontSize: 12 }}>{item.messages_count || 0} messages • Last {item.last_message_at || ''}</Text>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

export default Inbox;
