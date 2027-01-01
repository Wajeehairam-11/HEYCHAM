import { useCallback, useEffect, useRef, useState } from "react";
import {
  Phone,
  PhoneOff,
  Video,
  Mic,
  MicOff,
  Camera,
  CameraOff,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";


const ICE_SERVERS = {
  iceServers: [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ],
};

export default function CallPanel({
  socket,
  conversationId = null,
  currentUserId,
  otherUser = null,
  globalMode = false,
  buttonsOnly = false,
}) {
  const [call, setCall] = useState(null);
  const [callStatus, setCallStatus] = useState("");
  const [displayUser, setDisplayUser] = useState(otherUser);
  const [muted, setMuted] = useState(false);
  const [cameraOff, setCameraOff] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [error, setError] = useState("");

  const callRef = useRef(null);
  const peerRef = useRef(null);
  const streamRef = useRef(null);
  const remoteStreamRef = useRef(null);

  const localVideoRef = useRef(null);
const remoteVideoRef = useRef(null);
const remoteAudioRef = useRef(null);

useEffect(() => {
  if (localVideoRef.current && streamRef.current) {
    localVideoRef.current.srcObject = streamRef.current;
    localVideoRef.current.play().catch(() => {});
  }

  if (remoteVideoRef.current && remoteStreamRef.current) {
    remoteVideoRef.current.srcObject = remoteStreamRef.current;
    remoteVideoRef.current.play().catch(() => {});
  }
}, [call?.type]);

  const pendingOfferRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  
  const callAudioRef = useRef(null);
  

  const setActiveCall = useCallback((nextCall) => {
    callRef.current = nextCall;
    setCall(nextCall);
  }, []);

  // --------------------------------
// RINGTONE
// --------------------------------

const stopRingtone = useCallback(() => {
  if (callAudioRef.current) {
    callAudioRef.current.pause();
    callAudioRef.current.currentTime = 0;
    callAudioRef.current = null;
  }
}, []);

const playRingtone = useCallback(() => {
  stopRingtone();

  try {
    const audio = new Audio("/sounds/call.wav");
    audio.loop = true;
    audio.volume = 0.8;

    callAudioRef.current = audio;

    audio.play().catch((error) => {
      console.error("Call ringtone playback error:", error);
    });
  } catch (error) {
    console.error("Call ringtone error:", error);
  }
}, [stopRingtone]);

  // --------------------------------
  // MEDIA CLEANUP
  // --------------------------------

  const stopMedia = useCallback(() => {
    stopRingtone();

    if (peerRef.current) {
      peerRef.current.ontrack = null;
      peerRef.current.onicecandidate = null;
      peerRef.current.onconnectionstatechange = null;

      peerRef.current.close();
      peerRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        track.stop();
      });

      streamRef.current = null;
    }

    remoteStreamRef.current = null;
    pendingOfferRef.current = null;
    pendingCandidatesRef.current = [];

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    if (remoteAudioRef.current) {
      remoteAudioRef.current.srcObject = null;
    }

   setMuted(false);
setCameraOff(false);
setVideoEnabled(false);
setSpeakerOn(true);
  }, [stopRingtone]);

  // --------------------------------
  // MEDIA PERMISSIONS
  // --------------------------------

  const prepareMedia = useCallback(async (type) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Camera and microphone require HTTPS or localhost."
      );
    }

    const constraints = {
      audio: true,
      video: type === "video",
    };

    const stream = await navigator.mediaDevices.getUserMedia(
      constraints
    );

    streamRef.current = stream;

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = stream;
      localVideoRef.current.play().catch(() => {});
    }

    return stream;
  }, []);

  // --------------------------------
  // PEER CONNECTION
  // --------------------------------

  const createPeer = useCallback((callId) => {
    if (peerRef.current) {
      peerRef.current.close();
    }

    const peer = new RTCPeerConnection(ICE_SERVERS);

    peerRef.current = peer;

    const remoteStream = new MediaStream();

    remoteStreamRef.current = remoteStream;

    peer.ontrack = (event) => {
      const incomingTracks =
        event.streams?.[0]?.getTracks() || [event.track];

      incomingTracks.forEach((track) => {
        const alreadyExists = remoteStream
          .getTracks()
          .some((existing) => existing.id === track.id);

        if (!alreadyExists) {
          remoteStream.addTrack(track);
        }
      });

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
        remoteVideoRef.current.muted = !speakerOn;
        remoteVideoRef.current.play().catch(() => {});
      }

      if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
        remoteAudioRef.current.muted = !speakerOn;
        remoteAudioRef.current.play().catch(() => {});
      }
    };

    peer.onicecandidate = (event) => {
      if (event.candidate && socket?.connected) {
        socket.emit("call:ice-candidate", {
          callId,
          candidate: event.candidate,
        });
      }
    };

    peer.onconnectionstatechange = () => {
      if (peer.connectionState === "connected") {
        setCallStatus("Connected");
      }

      if (
        ["failed", "disconnected"].includes(
          peer.connectionState
        )
      ) {
        setCallStatus("Connection interrupted");
      }

      if (peer.connectionState === "closed") {
        setCallStatus("");
      }
    };

    return peer;
  }, [socket, speakerOn]);

  // --------------------------------
  // ICE CANDIDATE QUEUE
  // --------------------------------

  const addPendingCandidates = useCallback(async (peer) => {
    if (!peer?.remoteDescription) return;

    const candidates = [...pendingCandidatesRef.current];

    pendingCandidatesRef.current = [];

    for (const candidate of candidates) {
      try {
        await peer.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
      } catch (err) {
        console.error("Queued ICE candidate error:", err);
      }
    }
  }, []);

  const handleIceCandidate = useCallback(async (payload) => {
    const activeCall = callRef.current;

    if (
      !activeCall ||
      String(payload?.callId) !== String(activeCall.callId) ||
      !payload?.candidate
    ) {
      return;
    }

    const peer = peerRef.current;

    if (!peer || !peer.remoteDescription) {
      pendingCandidatesRef.current.push(payload.candidate);
      return;
    }

    try {
      await peer.addIceCandidate(
        new RTCIceCandidate(payload.candidate)
      );
    } catch (err) {
      console.error("ICE candidate error:", err);
    }
  }, []);

  // --------------------------------
  // HANDLE INCOMING OFFER
  // --------------------------------

  const handleOffer = useCallback(async (payload) => {
    const activeCall = callRef.current;

    if (!payload?.offer || !payload?.callId) return;

    if (
      !activeCall ||
      String(payload.callId) !== String(activeCall.callId)
    ) {
      pendingOfferRef.current = payload;
      return;
    }

if (payload.offer.sdp?.includes("m=video")) {
  setActiveCall({
    ...activeCall,
    type: "video",
  });

  setVideoEnabled(true);
  setCameraOff(true);
}

    try {
      let peer = peerRef.current;

      if (!peer) {
        peer = createPeer(payload.callId);

        const stream = await prepareMedia(activeCall.type);

        stream.getTracks().forEach((track) => {
          peer.addTrack(track, stream);
        });
      }

      await peer.setRemoteDescription(
        new RTCSessionDescription(payload.offer)
      );

      await addPendingCandidates(peer);

      const answer = await peer.createAnswer();

      await peer.setLocalDescription(answer);

      socket.emit("call:answer", {
        callId: payload.callId,
        answer,
      });

      setCallStatus("Connecting...");
    } catch (err) {
      console.error("Call offer error:", err);
      setError(
        err.message || "Unable to establish the call."
      );
    }
  }, [socket, createPeer, prepareMedia, addPendingCandidates]);


// --------------------------------
// START CALL
// --------------------------------

const requestCall = (type) => {
  if (!conversationId || !socket?.connected) return;

  window.dispatchEvent(
    new CustomEvent("heycham:start-call", {
      detail: {
        conversationId,
        type,
        otherUser,
      },
    })
  );
};

const startCall = async (
  type,
  targetConversationId = conversationId,
  targetUser = otherUser
) => {
  if (
    !socket?.connected ||
    !targetConversationId ||
    callRef.current
  ) {
    return;
  }
  console.log("START CALL CHECK:", {
  socketConnected: socket?.connected,
  conversationId: targetConversationId,
  callAlreadyActive: !!callRef.current,
  type,
});

  setError("");

  try {
  const response = await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => {
      reject(new Error("Call request timed out."));
    }, 10000);

    socket.emit(
      "call:initiate",
      {
        conversationId: targetConversationId,
        type,
      },
      (result) => {
        clearTimeout(timeout);

        console.log("CALL INITIATE RESPONSE:", result);

        resolve(result);
      }
    );
  });

    if (!response?.success || !response.call) {
      throw new Error(
        response?.message || "Unable to start call."
      );
    }

    setActiveCall(response.call);
    setDisplayUser(targetUser);
    setCallStatus("Calling...");

    playRingtone();
  } catch (err) {
    setError(err.message || "Unable to start call.");
  }
};

// --------------------------------
// GLOBAL CALL REQUEST LISTENER
// --------------------------------

useEffect(() => {
  if (!globalMode) return;

  const handleStartCallRequest = (event) => {
    const {
      conversationId: targetConversationId,
      type,
      otherUser: targetUser,
    } = event.detail || {};

    if (!targetConversationId || !type) return;

    if (!["voice", "video"].includes(type)) return;

    setDisplayUser(targetUser || null);

    startCall(
      type,
      targetConversationId,
      targetUser || null
    );
  };

  window.addEventListener(
    "heycham:start-call",
    handleStartCallRequest
  );

  return () => {
    window.removeEventListener(
      "heycham:start-call",
      handleStartCallRequest
    );
  };
}, [globalMode, socket, conversationId, otherUser]);
  // --------------------------------
  // ACCEPT CALL
  // --------------------------------

  const acceptCall = async () => {
    const activeCall = callRef.current;

    if (!activeCall || !socket?.connected) return;

    setError("");
    stopRingtone();

    try {
      const response = await new Promise((resolve) => {
        socket.emit(
          "call:accept",
          { callId: activeCall.callId },
          resolve
        );
      });

      if (!response?.success) {
        throw new Error(
          response?.message || "Unable to accept call."
        );
      }

      const acceptedCall = {
        ...activeCall,
        status: "accepted",
      };

      setActiveCall(acceptedCall);

      const stream = await prepareMedia(activeCall.type);

      const peer = createPeer(activeCall.callId);

      stream.getTracks().forEach((track) => {
        peer.addTrack(track, stream);
      });

      setCallStatus("Connecting...");

      if (pendingOfferRef.current) {
        const pending = pendingOfferRef.current;

        pendingOfferRef.current = null;

        await handleOffer(pending);
      }
    } catch (err) {
      console.error("Accept call error:", err);
      setError(err.message || "Unable to accept call.");

      socket.emit("call:end", {
        callId: activeCall.callId,
      });

      stopMedia();
      setActiveCall(null);
      setCallStatus("");
    }
  };

  // --------------------------------
  // REJECT CALL
  // --------------------------------

  const rejectCall = () => {
    const activeCall = callRef.current;

    if (!activeCall) return;

    socket?.emit("call:reject", {
      callId: activeCall.callId,
    });

    stopMedia();
    setActiveCall(null);
    setCallStatus("");
  };

  // --------------------------------
  // END CALL
  // --------------------------------

  const endCall = () => {
    const activeCall = callRef.current;

    if (activeCall && socket?.connected) {
      socket.emit("call:end", {
        callId: activeCall.callId,
      });
    }

    stopMedia();
    setActiveCall(null);
    setCallStatus("");
  };

  // --------------------------------
  // MUTE / CAMERA / SPEAKER
  // --------------------------------

  const toggleMute = () => {
    const next = !muted;

    streamRef.current?.getAudioTracks().forEach((track) => {
      track.enabled = !next;
    });

    setMuted(next);
  };

  const toggleCamera = async () => {
  try {
    // If video already exists, simply turn it on/off
    const existingTrack = streamRef.current?.getVideoTracks()[0];

    if (existingTrack) {
      const next = !existingTrack.enabled;
      existingTrack.enabled = next;
      setCameraOff(!next);
      return;
    }

    // Upgrade an active voice call to video
    const peer = peerRef.current;

    if (!peer || !callRef.current) {
      setError("No active call found.");
      return;
    }

    const videoStream = await navigator.mediaDevices.getUserMedia({
      video: true,
    });

    const videoTrack = videoStream.getVideoTracks()[0];

    if (!videoTrack) {
      throw new Error("Unable to access camera.");
    }

    const localStream = streamRef.current;

    if (localStream) {
      localStream.addTrack(videoTrack);
    } else {
      streamRef.current = videoStream;
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = streamRef.current;
      localVideoRef.current.play().catch(() => {});
    }

    peer.addTrack(videoTrack, streamRef.current);

    const offer = await peer.createOffer();
    await peer.setLocalDescription(offer);

    socket.emit("call:offer", {
      callId: callRef.current.callId,
      offer,
    });

    setVideoEnabled(true);
    setCameraOff(false);

    setActiveCall({
      ...callRef.current,
      type: "video",
    });
  } catch (err) {
    console.error("Camera upgrade error:", err);
    setError(err.message || "Unable to turn on camera.");
  }
};

const toggleSpeaker = () => {
  const next = !speakerOn;

  if (remoteVideoRef.current) {
    remoteVideoRef.current.muted = !next;
  }

  if (remoteAudioRef.current) {
    remoteAudioRef.current.muted = !next;
  }

  setSpeakerOn(next);
};

  // --------------------------------
  // SOCKET EVENTS
  // --------------------------------

    useEffect(() => {
   if (!socket || buttonsOnly) return;

    const onIncoming = (payload) => {
      if (String(payload?.receiverId) !== String(currentUserId)) {
        return;
      }

      if (callRef.current) return;

      setDisplayUser(payload?.caller || null);
setActiveCall(payload);
setCallStatus("Incoming call");
      setError("");

      playRingtone();
    };

    const onAccepted = async (payload) => {
      const activeCall = callRef.current;

      if (
        !activeCall ||
        String(payload?.callId) !== String(activeCall.callId)
      ) {
        return;
      }

      stopRingtone();

      try {
        const acceptedCall = {
          ...activeCall,
          status: "accepted",
        };

        setActiveCall(acceptedCall);

        const stream = await prepareMedia(activeCall.type);

        const peer = createPeer(activeCall.callId);

        stream.getTracks().forEach((track) => {
          peer.addTrack(track, stream);
        });

        const offer = await peer.createOffer();

        await peer.setLocalDescription(offer);

        socket.emit("call:offer", {
          callId: activeCall.callId,
          offer,
        });

        setCallStatus("Connecting...");
      } catch (err) {
        console.error("Outgoing call error:", err);

        setError(
          err.message ||
            "Camera or microphone access was denied."
        );

        socket.emit("call:end", {
          callId: activeCall.callId,
        });

        stopMedia();
        setActiveCall(null);
      }
    };

    const onOffer = (payload) => {
      handleOffer(payload);
    };

    const onAnswer = async (payload) => {
      const activeCall = callRef.current;

      if (
        !peerRef.current ||
        !activeCall ||
        String(payload?.callId) !== String(activeCall.callId) ||
        !payload?.answer
      ) {
        return;
      }

      try {
        await peerRef.current.setRemoteDescription(
          new RTCSessionDescription(payload.answer)
        );

        await addPendingCandidates(peerRef.current);

        setCallStatus("Connecting...");
      } catch (err) {
        console.error("Call answer error:", err);
        setError("Unable to connect the call.");
      }
    };

    const onCallEnded = (payload) => {
      const activeCall = callRef.current;

      if (
        !activeCall ||
        String(payload?.callId) !== String(activeCall.callId)
      ) {
        return;
      }

      stopMedia();
      setActiveCall(null);
      setCallStatus("Call ended");
    };

    const onCallMissed = (payload) => {
      const activeCall = callRef.current;

      if (
        !activeCall ||
        String(payload?.callId) !== String(activeCall.callId)
      ) {
        return;
      }

      stopMedia();
      setActiveCall(null);
      setCallStatus("Missed call");
    };

    const onCallRejected = (payload) => {
      const activeCall = callRef.current;

      if (
        !activeCall ||
        String(payload?.callId) !== String(activeCall.callId)
      ) {
        return;
      }

      stopMedia();
      setActiveCall(null);
      setCallStatus("Call rejected");
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accepted", onAccepted);
    socket.on("call:offer", onOffer);
    socket.on("call:answer", onAnswer);
    socket.on("call:ice-candidate", handleIceCandidate);
    socket.on("call:ended", onCallEnded);
    socket.on("call:missed", onCallMissed);
    socket.on("call:rejected", onCallRejected);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accepted", onAccepted);
      socket.off("call:offer", onOffer);
      socket.off("call:answer", onAnswer);
      socket.off("call:ice-candidate", handleIceCandidate);
      socket.off("call:ended", onCallEnded);
      socket.off("call:missed", onCallMissed);
      socket.off("call:rejected", onCallRejected);
    };
   }, [
    socket,
    buttonsOnly,
    conversationId,
    currentUserId,
    setActiveCall,
    playRingtone,
    stopRingtone,
    stopMedia,
    prepareMedia,
    createPeer,
    handleOffer,
    handleIceCandidate,
    addPendingCandidates,
  ]);
  // --------------------------------
  // CLEANUP ON UNMOUNT
  // --------------------------------

  useEffect(() => {
    return () => {
      stopMedia();
    };
  }, [stopMedia]);

  // --------------------------------
  // CALL BUTTONS
  // --------------------------------
if (globalMode && !call && !callStatus) {
  return null;
}
  if (!call && !callStatus) {
    return (
      <div className="heycham-call-buttons">
        <button
          type="button"
          title="Voice call"
         onClick={() => requestCall("voice")}
          disabled={!socket?.connected || !conversationId}
        >
          <Phone size={19} />
        </button>

        <button
          type="button"
          title="Video call"
          onClick={() => requestCall("video")}
          disabled={!socket?.connected || !conversationId}
        >
          <Video size={19} />
        </button>
      </div>
    );
  }

  // --------------------------------
  // CALL INTERFACE
  // --------------------------------

  return (
    <div className="heycham-call-overlay">
      <div className="heycham-call-card">

        <button
          className="heycham-call-close"
          type="button"
          onClick={endCall}
          aria-label="Close call"
        >
          <X size={20} />
        </button>

        <div className="heycham-call-person">
  {displayUser?.avatar ? (
    <img src={displayUser.avatar} alt="" />
  ) : (
    <div className="heycham-call-avatar">
      {(displayUser?.fullName ||
        displayUser?.username ||
        "U")
        .slice(0, 1)
        .toUpperCase()}
    </div>
  )}

  <h3>
    {displayUser?.fullName ||
      displayUser?.username ||
      "HEYCHAM user"}
  </h3>

  <p>{callStatus}</p>
</div>


        {/* Voice call remote audio */}
        <audio
          ref={remoteAudioRef}
          autoPlay
        />

        {/* Incoming call actions */}
        {call?.status === "ringing" &&
          String(call.receiverId) === String(currentUserId) && (
            <div className="heycham-incoming-actions">
              <button
                type="button"
                className="heycham-accept"
                onClick={acceptCall}
              >
                <Phone size={19} />
                Accept
              </button>

              <button
                type="button"
                className="heycham-reject"
                onClick={rejectCall}
              >
                <PhoneOff size={19} />
                Reject
              </button>
            </div>
          )}

        {/* Outgoing call */}
        {call?.status === "ringing" &&
          String(call.caller?._id || call.caller) ===
            String(currentUserId) && (
            <button
              type="button"
              className="heycham-reject"
              onClick={endCall}
            >
              <PhoneOff size={19} />
              Cancel call
            </button>
          )}

        {/* Connected call controls */}
        {call?.status === "accepted" && (
          <div className="heycham-call-controls">
            <button
              type="button"
              onClick={toggleMute}
              title={muted ? "Unmute" : "Mute"}
            >
              {muted ? <MicOff /> : <Mic />}
            </button>

            

            <button
              type="button"
              onClick={toggleSpeaker}
              title={speakerOn ? "Speaker on" : "Speaker off"}
            >
              {speakerOn ? <Volume2 /> : <VolumeX />}
            </button>

            <button
  type="button"
  onClick={toggleCamera}
  title={cameraOff ? "Turn camera on" : "Turn camera off"}
>
  {cameraOff ? <CameraOff /> : <Camera />}
</button>

            <button
              type="button"
              className="heycham-end-call"
              onClick={endCall}
              title="End call"
            >
              <PhoneOff />
            </button>
          </div>
        )}

        {error && (
          <p className="heycham-call-error">
            {error}
          </p>
        )}

      </div>
    </div>
  );
}
