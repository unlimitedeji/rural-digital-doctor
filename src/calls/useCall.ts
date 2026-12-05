import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { getCallPass, type CallPass } from '@/lib/call';
import { supabase } from '@/lib/supabase';
import { CallEngine } from './callEngine';
import { ensureCallPermissions } from './permissions';

/**
 * lobby: camera preview and settings before joining · joining · waiting: in the room alone ·
 * connected: both in · reconnecting: network blip, the SDK is retrying · lost: the call dropped, Retry
 * available · blocked: microphone or camera refused · error: the server refused (not paid, wrong time…) · ended.
 */
export type CallPhase = 'loading' | 'lobby' | 'joining' | 'waiting' | 'connected' | 'reconnecting' | 'lost' | 'blocked' | 'error' | 'ended';

export type VisitInfo = { mode: 'video' | 'audio'; role: 'patient' | 'doctor'; otherName: string; myName: string };

export function useCall(appointmentId: string) {
  const engine = useRef<CallEngine | null>(null);
  const pass = useRef<CallPass | null>(null);
  const [visit, setVisit] = useState<VisitInfo | null>(null);
  const [phase, setPhase] = useState<CallPhase>('loading');
  const [message, setMessage] = useState<string | null>(null);
  const [blocked, setBlocked] = useState<{ mic: boolean; camera: boolean; forever: boolean } | null>(null);
  const [otherUid, setOtherUid] = useState(0);
  const [otherHere, setOtherHere] = useState(false);
  const [otherCameraOff, setOtherCameraOff] = useState(false);
  const [otherLeftNote, setOtherLeftNote] = useState<string | null>(null);
  const [micOn, setMicOn] = useState(true);
  const [cameraOn, setCameraOn] = useState(true);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [weak, setWeak] = useState(false);
  const [seconds, setSeconds] = useState(0);

  // 1. Who is in this visit, and is it video or audio (row-level security limits this to the two parties).
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data: auth } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('appointments')
        .select('mode, patient_id, doctor_id, doctors(display_name), patient:profiles!appointments_patient_id_fkey(full_name)')
        .eq('id', appointmentId)
        .maybeSingle();
      if (!alive) return;
      const row = data as {
        mode: string;
        patient_id: string;
        doctor_id: string;
        doctors: { display_name: string } | null;
        patient: { full_name: string } | null;
      } | null;
      if (error || !row || (row.mode !== 'video' && row.mode !== 'audio')) {
        setPhase('error');
        setMessage('This visit is not a call, or it could not be found.');
        return;
      }
      const role = row.doctor_id === auth.user?.id ? 'doctor' : 'patient';
      const doctorName = row.doctors?.display_name ? `Dr ${row.doctors.display_name.replace(/^Dr\.?\s+/i, '')}` : 'Your doctor';
      const patientName = row.patient?.full_name || 'Your patient';
      setVisit({
        mode: row.mode,
        role,
        otherName: role === 'patient' ? doctorName : patientName,
        myName: role === 'patient' ? patientName : doctorName,
      });
      setSpeakerOn(row.mode === 'video');
      setCameraOn(row.mode === 'video');
      setPhase('lobby');
    })();
    return () => {
      alive = false;
    };
  }, [appointmentId]);

  const fetchPass = useCallback(async () => {
    const res = await getCallPass(appointmentId);
    if (res.pass) pass.current = res.pass;
    return res;
  }, [appointmentId]);

  // 2. In the lobby: ask for the microphone and camera, then start the preview.
  const prepare = useCallback(async () => {
    if (!visit) return;
    const video = visit.mode === 'video';
    const perm = await ensureCallPermissions(video);
    if (perm.mic !== 'granted' || perm.camera !== 'granted') {
      setBlocked({
        mic: perm.mic !== 'granted',
        camera: perm.camera !== 'granted',
        forever: perm.mic === 'blocked' || perm.camera === 'blocked',
      });
      setPhase('blocked');
      return;
    }
    setBlocked(null);
    setPhase((p) => (p === 'blocked' ? 'lobby' : p));
    if (!engine.current) {
      engine.current = new CallEngine(video, {
        onJoined: () => setPhase((p) => (p === 'connected' ? p : 'waiting')),
        onOtherJoined: () => {
          setOtherHere(true);
          setOtherLeftNote(null);
          setPhase('connected');
        },
        onOtherLeft: (dropped) => {
          setOtherHere(false);
          setOtherLeftNote(dropped ? 'Their connection dropped. Waiting for them to come back…' : 'They left the call.');
          setPhase('waiting');
        },
        onOtherCamera: setOtherCameraOff,
        onConnection: (state, why) => {
          if (state === 'connected') setPhase((p) => (p === 'reconnecting' ? 'waiting' : p));
          if (state === 'reconnecting') setPhase('reconnecting');
          if (state === 'failed') {
            setPhase('lost');
            setMessage(
              why === 'token'
                ? 'The call pass ran out. Tap Rejoin for a fresh one.'
                : why === 'banned'
                  ? 'This call has been closed.'
                  : 'The connection dropped. Check your network, then tap Rejoin.',
            );
          }
        },
        onQuality: setWeak,
        onTokenExpiring: async () => {
          const next = await fetchPass();
          if (next.pass) engine.current?.renewToken(next.pass.token);
        },
        onScreenShareStopped: () => setSharing(false),
      });
      engine.current.startPreview();
    }
  }, [visit, fetchPass]);

  useEffect(() => {
    if (phase === 'lobby') prepare();
  }, [phase, prepare]);

  // 3. Join: get a pass from the server (it checks who you are, payment and time), then enter the room.
  const join = useCallback(async () => {
    if (!engine.current || !visit) return;
    setPhase('joining');
    setMessage(null);
    const res = await fetchPass();
    if (!res.pass) {
      setPhase('error');
      setMessage(res.error ?? 'Could not start the call.');
      return;
    }
    setOtherUid(res.pass.otherUid);
    engine.current.join(res.pass, { micOn: true, cameraOn });
    engine.current.setMic(micOn);
    // The doctor joining starts the visit, so notes and prescriptions can be written.
    if (visit.role === 'doctor') {
      await supabase.rpc('doctor_update_visit', { p_appointment: appointmentId, p_status: 'in_progress' });
    }
  }, [appointmentId, visit, micOn, cameraOn, fetchPass]);

  /** After a dropped call: a fresh engine and pass. */
  const rejoin = useCallback(async () => {
    engine.current?.destroy();
    engine.current = null;
    setSharing(false);
    setOtherHere(false);
    await prepare();
    await join();
  }, [prepare, join]);

  const leave = useCallback(() => {
    engine.current?.destroy();
    engine.current = null;
    setPhase('ended');
  }, []);

  useEffect(() => () => engine.current?.destroy(), []);

  // Call length while both people are in.
  useEffect(() => {
    if (phase !== 'connected') return;
    const t = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const toggleMic = () => {
    engine.current?.setMic(!micOn);
    setMicOn(!micOn);
  };
  const toggleCamera = () => {
    if (sharing) return;
    engine.current?.setCamera(!cameraOn);
    setCameraOn(!cameraOn);
  };
  const toggleSpeaker = () => {
    engine.current?.setSpeaker(!speakerOn);
    setSpeakerOn(!speakerOn);
  };
  const switchCamera = () => engine.current?.switchCamera();
  const canShare = Platform.OS === 'android' && visit?.mode === 'video' && visit.role === 'doctor';
  const toggleShare = () => {
    if (!engine.current || !canShare) return;
    if (sharing) {
      engine.current.stopScreenShare(cameraOn);
      setSharing(false);
    } else if (engine.current.startScreenShare()) {
      setSharing(true);
    } else {
      setMessage('Screen sharing could not start on this phone.');
    }
  };

  return {
    visit,
    phase,
    message,
    blocked,
    otherUid,
    otherHere,
    otherCameraOff,
    otherLeftNote,
    micOn,
    cameraOn,
    speakerOn,
    sharing,
    canShare,
    weak,
    seconds,
    actions: { prepare, join, rejoin, leave, toggleMic, toggleCamera, toggleSpeaker, switchCamera, toggleShare },
  };
}
