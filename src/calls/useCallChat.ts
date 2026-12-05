import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

export type ChatMessage = { id: string; sender_id: string; body: string; created_at: string; pending?: boolean };

/**
 * Chat for one visit. Messages are saved with the visit (only its patient and doctor can read them)
 * and arrive live through Supabase Realtime, which applies the same access rules.
 */
export function useCallChat(appointmentId: string, myId: string | undefined, open: boolean) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    let alive = true;
    supabase
      .from('call_messages')
      .select('id, sender_id, body, created_at')
      .eq('appointment_id', appointmentId)
      .order('created_at')
      .limit(200)
      .then(({ data }) => alive && setMessages((data as ChatMessage[] | null) ?? []));

    const channel = supabase
      .channel(`call-chat-${appointmentId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'call_messages', filter: `appointment_id=eq.${appointmentId}` },
        (payload) => {
          const m = payload.new as ChatMessage;
          setMessages((list) => {
            if (list.some((x) => x.id === m.id)) return list;
            // Replace my own pending copy if this is it.
            const i = list.findIndex((x) => x.pending && x.sender_id === m.sender_id && x.body === m.body);
            if (i >= 0) return [...list.slice(0, i), m, ...list.slice(i + 1)];
            return [...list, m];
          });
          if (m.sender_id !== myId && !openRef.current) setUnread((n) => n + 1);
        },
      )
      .subscribe();
    return () => {
      alive = false;
      supabase.removeChannel(channel);
    };
  }, [appointmentId, myId]);

  useEffect(() => {
    if (open) setUnread(0);
  }, [open]);

  const send = useCallback(
    async (text: string) => {
      const body = text.trim().slice(0, 1000);
      if (!body || !myId) return false;
      const temp: ChatMessage = { id: `temp-${Date.now()}`, sender_id: myId, body, created_at: new Date().toISOString(), pending: true };
      setMessages((list) => [...list, temp]);
      setError(null);
      const { data, error: err } = await supabase
        .from('call_messages')
        .insert({ appointment_id: appointmentId, body })
        .select('id, sender_id, body, created_at')
        .single();
      if (err) {
        setMessages((list) => list.filter((x) => x.id !== temp.id));
        setError('Message not sent. Check your network and try again.');
        return false;
      }
      const saved = data as ChatMessage;
      setMessages((list) => {
        const withoutTemp = list.filter((x) => x.id !== temp.id);
        return withoutTemp.some((x) => x.id === saved.id) ? withoutTemp : [...withoutTemp, saved];
      });
      return true;
    },
    [appointmentId, myId],
  );

  return { messages, unread, error, send };
}
