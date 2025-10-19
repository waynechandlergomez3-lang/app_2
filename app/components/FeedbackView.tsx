import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, Switch } from 'react-native';
import { apiFetch } from '../_lib/api';

const FeedbackView = ({ onClose }: { onClose?: () => void }) => {
  const [rating, setRating] = useState(5);
  const [comments, setComments] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [includeUserDetails, setIncludeUserDetails] = useState(true);

  const submit = async () => {
    setSubmitting(true);
    try {
      const payload = { rating: Number(rating), comments, include_user_details: !!includeUserDetails };
      const res = await apiFetch('/api/feedback', { method: 'POST', body: JSON.stringify(payload) });
      const data = res?.data ?? res ?? {};
      if (data && (data.success || data.id)) {
        Alert.alert('Thank you', 'Feedback submitted successfully');
        if (onClose) onClose();
      } else {
        Alert.alert('Failed', 'Failed to submit feedback');
      }
    } catch (e: any) {
      Alert.alert('Error', String(e?.message || e));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ padding: 16 }}>
      <Text style={{ fontWeight: '700', fontSize: 18, marginBottom: 8 }}>Send Feedback</Text>
      <Text style={{ marginBottom: 6 }}>Rating</Text>
      <View style={{ flexDirection: 'row', marginBottom: 12, alignItems: 'center' }}>
        {[1,2,3,4,5].map((i) => (
          <TouchableOpacity key={i} onPress={() => setRating(i)} style={{ marginRight: 6 }}>
            <Text style={{ fontSize: 24, color: i <= rating ? '#FFD700' : '#ccc' }}>★</Text>
          </TouchableOpacity>
        ))}
        <Text style={{ marginLeft: 8, color: '#666' }}>({rating}/5)</Text>
      </View>
      <Text style={{ marginBottom: 6 }}>Comments</Text>
      <TextInput value={comments} onChangeText={setComments} multiline numberOfLines={4} style={{ borderWidth: 1, borderColor: '#ccc', padding: 8, marginBottom: 12, minHeight: 100 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
        <Switch value={includeUserDetails} onValueChange={setIncludeUserDetails} />
        <Text style={{ marginLeft: 8, color: '#333' }}>Include my details</Text>
      </View>
      <TouchableOpacity onPress={submit} disabled={submitting} style={{ backgroundColor: '#C34C4D', padding: 12, borderRadius: 8 }}>
        <Text style={{ color: 'white', textAlign: 'center' }}>{submitting ? 'Sending...' : 'Send Feedback'}</Text>
      </TouchableOpacity>
    </View>
  );
};

export default FeedbackView;
