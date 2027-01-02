import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import api from "../services/api";
import {
  ArrowLeft, Camera, Heart, ImagePlus, Plus, Send, Trash2,
  X, Eye, Video, Sparkles, Users, Play, SwitchCamera,
  Download, Type, Sticker, Music2, SlidersHorizontal,
  WandSparkles, Brush, MoreHorizontal, Grid2X2
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import "./Stories.css";

const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:5000/api";
const token = () => localStorage.getItem("heycham_token");
// STORY AESTHETIC FILTERS
const storyFilters = [
  { id: "natural", name: "Natural", css: "none" },
  { id: "soft", name: "Soft Glow", css: "brightness(1.08) contrast(.92) saturate(1.08)" },
  { id: "warm", name: "Golden Hour", css: "sepia(.18) saturate(1.25) brightness(1.05)" },
  { id: "dreamy", name: "Dreamy", css: "brightness(1.12) contrast(.85) saturate(.9)" },
  { id: "vintage", name: "Vintage", css: "sepia(.32) contrast(.9) saturate(.8)" },
  { id: "rose", name: "Rose", css: "sepia(.12) hue-rotate(315deg) saturate(1.2)" },
  { id: "cinematic", name: "Cinematic", css: "contrast(1.2) saturate(.85) brightness(.92)" },
  { id: "vivid", name: "Vivid", css: "saturate(1.5) contrast(1.08)" },
  { id: "moody", name: "Moody", css: "brightness(.85) contrast(1.2) saturate(.9)" },
  { id: "peach", name: "Peach", css: "sepia(.15) saturate(1.3) hue-rotate(340deg)" },
];

// BEAUTY & MAKEUP EFFECTS
const beautyEffects = [
  { id: "none", name: "Original", css: "none" },
  { id: "glow", name: "Skin Glow", css: "brightness(1.09) contrast(.91) saturate(1.08)" },
  { id: "soft-skin", name: "Soft Skin", css: "brightness(1.06) contrast(.88)" },
  { id: "pink", name: "Rosy", css: "sepia(.08) hue-rotate(320deg) saturate(1.18)" },
  { id: "sun-kissed", name: "Sun Kissed", css: "sepia(.22) brightness(1.08) saturate(1.2)" },
  { id: "doll", name: "Doll Glow", css: "brightness(1.13) contrast(.88) saturate(1.12)" },
  { id: "fresh", name: "Fresh Face", css: "brightness(1.08) saturate(1.15) contrast(.94)" },
  { id: "matte", name: "Matte", css: "contrast(.92) saturate(.85) brightness(1.04)" },
];
async function request(endpoint, options = {}) {
  const response = await fetch(`${API_BASE}/stories${endpoint}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token()}`,
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers,
    },
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Something went wrong.");
  }

  return data;
}

function Stories() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();

  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeGroup, setActiveGroup] = useState(null);
  const [activeIndex, setActiveIndex] = useState(0);

  const [uploadOpen, setUploadOpen] = useState(
  searchParams.get("create") === "true"
);
  const [selectedFile, setSelectedFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [caption, setCaption] = useState("");
  const [audience, setAudience] = useState("everyone");
  const [uploading, setUploading] = useState(false);

const [editorTab, setEditorTab] = useState("");
const [selectedFilter, setSelectedFilter] = useState("natural");
const [selectedEffect, setSelectedEffect] = useState("none");
const [editorText, setEditorText] = useState("");

const [storyElements, setStoryElements] = useState([]);
const [mentionedUsers, setMentionedUsers] = useState([]);
const [mentionQuery, setMentionQuery] = useState("");
const [mentionResults, setMentionResults] = useState([]);
const [mentionLoading, setMentionLoading] = useState(false);

const previewRef = useRef(null);
const dragRef = useRef(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraMode, setCameraMode] = useState("photo");
  const [recording, setRecording] = useState(false);

  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsTab, setInsightsTab] = useState("viewers");
  const [insights, setInsights] = useState({ viewers: [], likes: [] });
  const [insightsLoading, setInsightsLoading] = useState(false);

  const [highlightOpen, setHighlightOpen] = useState(false);
  const [highlightTitle, setHighlightTitle] = useState("");
  const [highlights, setHighlights] = useState([]);
  const [highlightLoading, setHighlightLoading] = useState(false);
const [highlightSaving, setHighlightSaving] = useState(false);
  const [error, setError] = useState("");
  const [paused, setPaused] = useState(false);
  const [storyReply, setStoryReply] = useState("");
const [sendingStoryReply, setSendingStoryReply] = useState(false);
const [storyProgress, setStoryProgress] = useState(0);

  const fileRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const autoOpenedRef = useRef(false);
const [creatingHighlight, setCreatingHighlight] = useState(false);

  const currentUserId = user?._id || user?.id;
function addStoryElement(type, value, userId = null) {
  const element = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
    type,
    value,
    userId,
    x: 50,
    y: 50,
    rotation: 0,
    scale: 1,
  };

  setStoryElements(previous => [...previous, element]);
}

function handleElementPointerDown(event, elementId) {
  event.preventDefault();
  event.stopPropagation();

  const bounds = previewRef.current?.getBoundingClientRect();
  if (!bounds) return;

  event.currentTarget.setPointerCapture(event.pointerId);

  dragRef.current = {
    elementId,
    pointerId: event.pointerId,
    bounds,
  };
}

function handleElementPointerMove(event) {
  if (!dragRef.current) return;

  const { elementId, bounds, pointerId } = dragRef.current;

  if (event.pointerId !== pointerId) return;

  const x = Math.max(
    0,
    Math.min(100, ((event.clientX - bounds.left) / bounds.width) * 100)
  );

  const y = Math.max(
    0,
    Math.min(100, ((event.clientY - bounds.top) / bounds.height) * 100)
  );

  setStoryElements(previous =>
    previous.map(element =>
      element.id === elementId
        ? { ...element, x, y }
        : element
    )
  );
}

function handleElementPointerUp() {
  dragRef.current = null;
}

  const myGroup = groups.find(
    group => String(group.user?._id) === String(currentUserId)
  );

  useEffect(() => {
  if (!mentionQuery.trim()) {
    setMentionResults([]);
    return;
  }

  const timeout = setTimeout(async () => {
    try {
      setMentionLoading(true);

      const { data } = await api.get(
        `/chats/users?search=${encodeURIComponent(mentionQuery)}`
      );

      setMentionResults(
        (data.users || []).filter(
          person =>
            !mentionedUsers.some(
              selected => String(selected._id) === String(person._id)
            )
        )
      );
    } catch (error) {
      console.error("Story mention search:", error);
      setMentionResults([]);
    } finally {
      setMentionLoading(false);
    }
  }, 350);

  return () => clearTimeout(timeout);
}, [mentionQuery, mentionedUsers]);

function selectMentionUser(person) {
  if (mentionedUsers.length >= 20) {
    setError("You can mention up to 20 people.");
    return;
  }

  setMentionedUsers(previous => [...previous, person]);

  addStoryElement("mention", `@${person.username}`, person._id);

  setMentionQuery("");
  setMentionResults([]);
  setEditorTab("");
}

  const otherGroups = groups.filter(
    group => String(group.user?._id) !== String(currentUserId)
  );

  const activeStory = activeGroup?.stories?.[activeIndex];
const activeFilter = storyFilters.find(
  filter => filter.id === selectedFilter
);

const activeEffect = beautyEffects.find(
  effect => effect.id === selectedEffect
);

const previewStyle = {
  filter: [
    activeFilter?.css || "none",
    activeEffect?.css || "none",
  ].filter(value => value !== "none").join(" "),
  transition: "filter 0.3s ease",
};
  const isOwnStory =
    String(activeGroup?.user?._id) === String(currentUserId);

  const loadStories = useCallback(async () => {
    try {
      setLoading(true);
      const data = await request("");
      setGroups(data.stories || []);
      return data.stories || [];
    } catch (err) {
      setError(err.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories]);

 // Open requested story or create modal from Home.
useEffect(() => {
  if (loading || autoOpenedRef.current) return;

  const create = searchParams.get("create");
  const targetUser = searchParams.get("user");

  if (create === "true") {
    autoOpenedRef.current = true;
    openUpload();
    return;
  }

  if (targetUser) {
    const group = groups.find(
      item => String(item.user?._id || item.user?.id) === String(targetUser)
    );

    if (group) {
      autoOpenedRef.current = true;
      openViewer(group);
    } else if (groups.length > 0) {
      autoOpenedRef.current = true;
      setError("This story is unavailable or you don't have permission to view it.");
    }
  }
}, [groups, loading, searchParams]);

  useEffect(() => {
  return () => {
    clearTimeout(timerRef.current);

    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;

    if (preview) {
      URL.revokeObjectURL(preview);
    }
  };
}, [preview]);

  function openUpload() {
    setError("");
    setSelectedFile(null);
    setPreview("");
    setCaption("");
    setAudience("everyone");
    setUploadOpen(true);
  }

  function closeUpload() {
  if (uploading) return;

  setUploadOpen(false);
  setSelectedFile(null);
  setPreview("");
  setEditorTab("");
  setError("");

  navigate("/home", { replace: true });
}

  function openEditorTab(tab) {
  setEditorTab(previous => previous === tab ? "" : tab);
}

function downloadStoryPreview() {
  if (!preview) {
    fileRef.current?.click();
    return;
  }

  const link = document.createElement("a");
  link.href = preview;
  link.download = selectedFile?.name || "heycham-story";
  document.body.appendChild(link);
  link.click();
  link.remove();
}

  function handleFile(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const allowed = [
      "image/jpeg", "image/png", "image/webp", "image/gif",
      "video/mp4", "video/webm", "video/quicktime",
    ];

    if (!allowed.includes(file.type)) {
      setError("Please select a supported photo or video.");
      event.target.value = "";
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      setError("File size must be below 50 MB.");
      event.target.value = "";
      return;
    }

    setSelectedFile(file);
setPreview(URL.createObjectURL(file));

setSelectedFilter("natural");
setSelectedEffect("none");
setEditorText("");
setEditorTab("");

setError("");
  }

  async function publishStory(event) {
    event.preventDefault();

    if (!selectedFile) {
      setError("Please select or capture a photo/video.");
      return;
    }

    try {
      setUploading(true);
      setError("");

      const formData = new FormData();
      formData.append("media", selectedFile);
      formData.append(
        "type",
        selectedFile.type.startsWith("video") ? "video" : "photo"
      );
      formData.append("caption", caption.trim());
      formData.append(
  "elements",
  JSON.stringify(storyElements)
);

formData.append(
  "mentions",
  JSON.stringify(mentionedUsers.map(person => person._id))
);
      formData.append("audience", audience);
formData.append(
  "filters",
  JSON.stringify([selectedFilter, selectedEffect])
);
      await request("", { method: "POST", body: formData });

      setUploadOpen(false);
      setSelectedFile(null);
      setPreview("");

      const updated = await loadStories();
      const own = updated.find(
        group => String(group.user?._id) === String(currentUserId)
      );

      if (own) openViewer(own, own.stories.length - 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  }

  async function openViewer(group, index = 0) {
    setActiveGroup(group);
    setActiveIndex(index);
    setPaused(false);
    setInsightsOpen(false);

    const story = group.stories[index];

    if (String(group.user?._id) !== String(currentUserId)) {
      try {
        await request(`/${story._id}/view`, { method: "POST" });
        await loadStories();
      } catch (err) {
        console.error(err);
      }
    }
  }

  function closeViewer() {
    setActiveGroup(null);
    setActiveIndex(0);
    clearTimeout(timerRef.current);
  }

  function nextStory() {
    if (!activeGroup) return;

    if (activeIndex < activeGroup.stories.length - 1) {
      setActiveIndex(index => index + 1);
      return;
    }

    const position = groups.findIndex(
      group => String(group.user?._id) === String(activeGroup.user?._id)
    );

    if (groups[position + 1]) {
  setActiveGroup(groups[position + 1]);
  setActiveIndex(0);
  setPaused(false);
    } else {
      closeViewer();
      navigate("/home");
    }
  }

  function previousStory() {
    if (activeIndex > 0) {
      setActiveIndex(index => index - 1);
      return;
    }

    const position = groups.findIndex(
      group => String(group.user?._id) === String(activeGroup?.user?._id)
    );

    if (groups[position - 1]) {
      setActiveGroup(groups[position - 1]);
      setActiveIndex(groups[position - 1].stories.length - 1);
    }
  }

  useEffect(() => {
  if (!activeStory || paused || insightsOpen || highlightOpen) return;

  setStoryProgress(0);

  const duration = activeStory.type === "video" ? 15000 : 5000;
  const startTime = Date.now();

  const interval = setInterval(() => {
    const elapsed = Date.now() - startTime;
    const progress = Math.min((elapsed / duration) * 100, 100);

    setStoryProgress(progress);

    if (progress >= 100) {
      clearInterval(interval);
      nextStory();
    }
  }, 50);

  return () => clearInterval(interval);
}, [activeStory?._id, paused, insightsOpen, highlightOpen]);

  async function openInsights(tab = "viewers") {
  if (!activeStory || !isOwnStory) return;

  setInsightsTab(tab);
  setInsightsOpen(true);
  setInsightsLoading(true);

 try {
  const data = await request(`/${activeStory._id}/insights`);

  console.log("FULL INSIGHTS RESPONSE:", data);
  console.log("VIEWERS DATA:", data.viewers);

  const viewers = (data.viewers || [])
    .map(item => item.user || item)
    .filter(person => person && person._id);

  const likes = (data.likes || [])
    .map(item => item.user || item)
    .filter(person => person && person._id);

  setInsights({ viewers, likes });
} catch (err) {
  setError(err.message);
  } finally {
    setInsightsLoading(false);
  }
}

async function addToHighlight(highlightId = null) {
  if (!activeStory || highlightSaving) return;

  const title = highlightTitle.trim();

  if (!highlightId && !title) {
    setError("Please enter a highlight name.");
    return;
  }

  try {
    setHighlightSaving(true);
    setError("");

    await request(`/${activeStory._id}/highlight`, {
      method: "POST",
      body: JSON.stringify(
        highlightId ? { highlightId } : { title }
      ),
    });

    setHighlightOpen(false);
    setHighlightTitle("");
    setCreatingHighlight(false);

    window.dispatchEvent(
      new Event("heycham:highlights-updated")
    );

    await loadStories();

  } catch (err) {
    setError(err.message);

  } finally {
    setHighlightSaving(false);
  }
}

async function openHighlightPicker() {
  setHighlightOpen(true);
  setHighlightLoading(true);
  setHighlightTitle("");
  setCreatingHighlight(false);
  setError("");

  try {
    const data = await request("/highlights");
    setHighlights(data.highlights || []);

  } catch (err) {
    setError(err.message);

  } finally {
    setHighlightLoading(false);
  }
}

async function sendStoryReply(event) {
  event.preventDefault();

  if (!activeStory || !storyReply.trim() || sendingStoryReply) {
    return;
  }

  const receiverId = activeGroup?.user?._id;
  const text = storyReply.trim();

  if (!receiverId) {
    setError("Unable to identify story owner.");
    return;
  }

  try {
    setSendingStoryReply(true);
    setError("");

    // Open or create the real DM conversation
    const { data: conversationData } = await api.post(
      `/chats/conversations/${receiverId}`
    );

    const conversationId = conversationData.conversation?._id;

    if (!conversationId) {
      throw new Error("Unable to open conversation.");
    }

    // Send through the existing real-time chat API
    await api.post(`/chats/${conversationId}/messages`, {
      text: `↩ Replied to your story: ${
        activeStory.caption?.trim() || "Shared a moment"
      }\n\n${text}`,
    });

    setStoryReply("");
    setError("");

    // Keep the story open after sending
  } catch (err) {
    console.error("Story reply failed:", err);

    setError(
      err.response?.data?.message ||
      "Unable to send story reply."
    );
  } finally {
    setSendingStoryReply(false);
  }
}

  async function toggleLike() {
    if (!activeStory) return;

    try {
      const data = await request(`/${activeStory._id}/like`, {
        method: "POST",
      });

      const liked = data.liked;

      setActiveGroup(previous => ({
        ...previous,
        stories: previous.stories.map(story =>
          story._id === activeStory._id
            ? {
                ...story,
                hasLiked: liked,
                likeCount: data.likeCount,
              }
            : story
        ),
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  // Camera
  async function openCamera() {
    try {
      setError("");
      setCameraOpen(true);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user" },
        audio: true,
      });

      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setCameraOpen(false);
      setError("Camera permission denied or camera is unavailable.");
    }
  }

  function stopCamera() {
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    recorderRef.current = null;
    setRecording(false);
  }

  function closeCamera() {
    stopCamera();
    setCameraOpen(false);
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video) return;

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    canvas.getContext("2d").drawImage(video, 0, 0);

    canvas.toBlob(blob => {
      if (!blob) return;

      const file = new File([blob], `heycham-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });

      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      closeCamera();
    }, "image/jpeg", 0.92);
  }

  function startRecording() {
    if (!streamRef.current || !window.MediaRecorder) {
      setError("Video recording is not supported in this browser.");
      return;
    }

    chunksRef.current = [];

    const recorder = new MediaRecorder(streamRef.current);
    recorderRef.current = recorder;

    recorder.ondataavailable = event => {
      if (event.data.size) chunksRef.current.push(event.data);
    };

    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, {
        type: recorder.mimeType || "video/webm",
      });

      const file = new File([blob], `heycham-${Date.now()}.webm`, {
        type: blob.type,
      });

      setSelectedFile(file);
      setPreview(URL.createObjectURL(file));
      closeCamera();
    };

    recorder.start();
    setRecording(true);
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") {
      recorderRef.current.stop();
    }
  }

  return (
    <div className="stories-page">
      

      {error && !uploadOpen && (
        <div className="stories-error">{error}</div>
      )}

      
 {/* HEYCHAM - INSTAGRAM STYLE STORY EDITOR */}
{uploadOpen && (
  <div className="story-editor-screen">

    <input
  ref={fileRef}
  type="file"
  accept="image/*,video/mp4,video/webm,video/quicktime"
  multiple
  hidden
  onChange={handleFile}
/>

    {editorTab === "music" ? (
      /* MUSIC SELECTION SCREEN */
      <div className="story-music-screen">

        <header className="story-music-header">
          <button type="button" onClick={() => setEditorTab("")}>
            <ArrowLeft />
          </button>
          <h2>Add Music</h2>
          <span />
        </header>

        <div className="story-music-empty">
          <Music2 size={48} />
          <h3>Music is coming soon</h3>
          <p>
            We're preparing our music library.
            Licensed songs will appear here soon.
          </p>
          <button
            type="button"
            onClick={() => setEditorTab("")}
          >
            Back to Story
          </button>
        </div>

      </div>
    ) : (
      <>
        <header className="story-editor-top">
          <button type="button" onClick={closeUpload}>
            <ArrowLeft />
          </button>

          <span>Create Story</span>

          <button type="button" onClick={downloadStoryPreview}>
            <Download />
          </button>
        </header>

        {!preview ? (
          <div className="story-editor-empty">
            <button type="button" onClick={() => fileRef.current?.click()}>
              <ImagePlus size={30} />
              <strong>Choose from Gallery</strong>
            </button>

            <button type="button" onClick={openCamera}>
              <Camera size={30} />
              <strong>Open Camera</strong>
            </button>
          </div>
        ) : (
          <>
            <div className="story-editor-stage">

              <div className="story-editor-preview" ref={previewRef}>

                {selectedFile?.type.startsWith("video") ? (
                  <video
  ref={videoRef}
  src={preview}
  autoPlay
  controls
  loop
  playsInline
  style={previewStyle}
/>
                ) : (
                  <img
                    src={preview}
                    alt="Story preview"
                    style={previewStyle}
                  />
                )}

                {storyElements.map(element => (
  <div
    key={element.id}
    className={`story-draggable-element story-element-${element.type}`}
    style={{
      left: `${element.x}%`,
      top: `${element.y}%`,
      transform: `translate(-50%, -50%) rotate(${element.rotation}deg) scale(${element.scale})`,
      touchAction: "none",
      cursor: "grab",
    }}
    onPointerDown={event =>
      handleElementPointerDown(event, element.id)
    }
    onPointerMove={handleElementPointerMove}
    onPointerUp={handleElementPointerUp}
    onPointerCancel={handleElementPointerUp}
  >
    {element.value}
  </div>
))}

                <button
                  type="button"
                  className="story-editor-remove"
                  onClick={() => {
                    URL.revokeObjectURL(preview);
                    setPreview("");
                    setSelectedFile(null);
                    setSelectedFilter("natural");
                    setSelectedEffect("none");
                    setEditorText("");
                  }}
                >
                  <X />
                </button>

              </div>

              <aside className="story-editor-tools">
                {[
                  { id: "text", label: "Text", icon: Type },
                  { id: "mention", label: "Mention", icon: Users },
                  { id: "stickers", label: "Stickers", icon: Sticker },
                  { id: "music", label: "Music", icon: Music2 },
                  { id: "filters", label: "Filters", icon: SlidersHorizontal },
                  { id: "effects", label: "Effects", icon: WandSparkles },
                  { id: "draw", label: "Draw", icon: Brush },
                  { id: "more", label: "More", icon: MoreHorizontal },
                  { id: "layout", label: "Layout", icon: Grid2X2 },
                ].map(tool => {
                  const Icon = tool.icon;

                  return (
                    <button
                      type="button"
                      key={tool.id}
                      className={editorTab === tool.id ? "active" : ""}
                      onClick={() => openEditorTab(tool.id)}
                    >
                      <Icon size={23} />
                      <span>{tool.label}</span>
                    </button>
                  );
                })}
              </aside>

              {/* TEXT EDITOR OVER PHOTO */}
              {editorTab === "text" && (
                <div className="story-floating-editor story-text-editor">
                  <input
                    autoFocus
                    value={editorText}
                    onChange={event => setEditorText(event.target.value)}
                    placeholder="Type something..."
                    maxLength={150}
                  />

                  <button
                    type="button"
                    onClick={() => {
  if (editorText.trim()) {
    addStoryElement("text", editorText.trim());
    setEditorText("");
  }

  setEditorTab("");
}}
                  >
                    Done
                  </button>
                </div>
              )}

              {/* STICKERS OVER PHOTO */}
              {editorTab === "stickers" && (
                <div className="story-floating-editor story-sticker-editor">
                  {["✨", "🤍", "🌸", "☀️", "🦋", "💗", "🌷", "⭐"].map(item => (
                    <button
                      type="button"
                      key={item}
                      onClick={() => {
                       addStoryElement("sticker", item);
setEditorTab("");
                      }}
                    >
                      {item}
                    </button>
                  ))}
                </div>
              )}

              {editorTab === "mention" && (
  <div className="story-floating-editor story-mention-editor">
    <input
      autoFocus
      value={mentionQuery}
      onChange={event =>
        setMentionQuery(event.target.value.replace(/^@/, ""))
      }
      placeholder="Search username..."
    />

    {mentionLoading && <p>Searching...</p>}

    {mentionResults.map(person => (
      <button
        type="button"
        key={person._id}
        onClick={() => selectMentionUser(person)}
      >
        {person.avatar
          ? <img src={person.avatar} alt="" />
          : <span>{person.username?.charAt(0)}</span>}

        <strong>@{person.username}</strong>
      </button>
    ))}

    {!mentionLoading &&
      mentionQuery.length >= 2 &&
      mentionResults.length === 0 && (
        <p>No users found.</p>
      )}
  </div>
)}

              {/* FILTER SELECTION */}
              {editorTab === "filters" && (
                <div className="story-floating-editor story-filter-editor">
                  {storyFilters.map(filter => (
                    <button
                      type="button"
                      key={filter.id}
                      className={selectedFilter === filter.id ? "selected" : ""}
                      onClick={() => setSelectedFilter(filter.id)}
                    >
                      <span>{filter.name}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    className="story-tool-done"
                    onClick={() => setEditorTab("")}
                  >
                    Done
                  </button>
                </div>
              )}

              {/* BEAUTY EFFECTS */}
              {editorTab === "effects" && (
                <div className="story-floating-editor story-filter-editor">
                  {beautyEffects.map(effect => (
                    <button
                      type="button"
                      key={effect.id}
                      className={selectedEffect === effect.id ? "selected" : ""}
                      onClick={() => setSelectedEffect(effect.id)}
                    >
                      <WandSparkles size={18} />
                      <span>{effect.name}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    className="story-tool-done"
                    onClick={() => setEditorTab("")}
                  >
                    Done
                  </button>
                </div>
              )}

              {editorTab === "draw" && (
                <div className="story-floating-editor">
                  <p>Drawing tools coming soon.</p>
                  <button type="button" onClick={() => setEditorTab("")}>
                    Done
                  </button>
                </div>
              )}

              {editorTab === "more" && (
                <div className="story-floating-editor">
                  <p>More creative tools coming soon.</p>
                  <button type="button" onClick={() => setEditorTab("")}>
                    Done
                  </button>
                </div>
              )}

            </div>

            <div className="story-editor-bottom">

              <div className="story-editor-share-row">

                <select
  value={audience}
  onChange={event => setAudience(event.target.value)}
  disabled={uploading}
>
  <option value="everyone">Your Story</option>
  <option value="followers">Followers</option>
  <option value="close_friends">Close Friends 🤍</option>
</select>

                <button
                  type="button"
                  disabled={uploading}
                  onClick={publishStory}
                >
                  {uploading ? "Sharing..." : "Share Story"}
                  <Send size={17} />
                </button>

              </div>
            </div>
          </>
        )}

        {error && <div className="stories-error">{error}</div>}
      </>
    )}

  </div>
)}
{activeStory && (
  <div className="story-viewer-overlay">
<div className="story-viewer">

  <div className="story-progress-list">
    {activeGroup.stories.map((story, index) => (
      <div className="story-progress-track" key={story._id}>
        <div
          className="story-progress-fill"
          style={{
            width:
              index < activeIndex
                ? "100%"
                : index === activeIndex
                  ? `${storyProgress}%`
                  : "0%",
          }}
        />
      </div>
    ))}
  </div>

  <div className="story-viewer-header">
  <div className="story-viewer-profile">
    {activeGroup.user.avatar
      ? <img src={activeGroup.user.avatar} alt="" />
      : <span>{activeGroup.user.name?.charAt(0)}</span>}

    <div>
      <strong>
        {activeGroup.user.name || activeGroup.user.username}
      </strong>

      <small>
        {activeStory.audience === "close_friends"
          ? "Close Friends"
          : "Moment"}
      </small>
    </div>
  </div>

  <button
    type="button"
    onClick={(e) => {
      e.preventDefault();
      e.stopPropagation();
      closeViewer();
      navigate("/home");
    }}
  >
    <X />
  </button>
</div>

            <div className="story-viewer-media"
              onTouchStart={() => setPaused(true)}
              onTouchEnd={() => setPaused(false)}>

              {activeStory.type === "video"
  ? <video
      key={activeStory._id}
      src={activeStory.media?.[0]?.url}
      autoPlay
      playsInline
      controls
      onEnded={nextStory}
    />
  : <img
      key={activeStory._id}
      src={activeStory.media?.[0]?.url}
      alt={activeStory.caption || "Story"}
    />}
    
{(activeStory.elements || []).map((element, index) => (
  <div
    key={element._id || element.id || index}
    className={`story-draggable-element story-element-${element.type}`}
    style={{
      position: "absolute",
      left: `${element.x}%`,
      top: `${element.y}%`,
      transform: `translate(-50%, -50%) rotate(${element.rotation || 0}deg) scale(${element.scale || 1})`,
      zIndex: 10,
      pointerEvents: "none",
    }}
  >
    {element.value}
  </div>
))}
              <button className="story-nav-left" onClick={previousStory} />
              <button className="story-nav-right" onClick={nextStory} />

              {activeStory.caption && (
                <div className="story-viewer-caption">
                  {activeStory.caption}
                </div>
              )}
            </div>

            {isOwnStory ? (
              <div className="story-owner-actions">
                <button onClick={() => openInsights("viewers")}>
                  <Eye size={20} />
                  <span>{activeStory.viewCount || 0}</span>
                  <small>Views</small>
                </button>

                <button onClick={() => openInsights("likes")}>
                  <Heart size={20} />
                  <span>{activeStory.likeCount || 0}</span>
                  <small>Likes</small>
                </button>

                <button onClick={openHighlightPicker}>
  <Sparkles size={20} />
  <small>Highlight</small>
</button>

                <button onClick={deleteStory}>
                  <Trash2 size={20} />
                  <small>Delete</small>
                </button>
              </div>
            ) : (
              <div className="story-viewer-footer">

  <form
    className="story-reply-form"
    onSubmit={sendStoryReply}
  >
    <input
      type="text"
      value={storyReply}
      onChange={(event) => setStoryReply(event.target.value)}
      placeholder="Send message..."
      maxLength={5000}
      disabled={sendingStoryReply}
    />

    <button
      type="submit"
      disabled={!storyReply.trim() || sendingStoryReply}
      title="Send reply"
    >
      <Send size={20} />
    </button>
  </form>

  <button
    type="button"
    onClick={toggleLike}
    className={`story-like-button ${
      activeStory.hasLiked ? "liked" : ""
    }`}
    title="Like story"
  >
    <Heart
      fill={activeStory.hasLiked ? "currentColor" : "none"}
      size={25}
    />
  </button>

</div>
            )}
          </div>
        </div>
      )}

      {/* VIEWERS / LIKES */}
      {insightsOpen && (
        <div className="story-insights-overlay">
          <div className="story-insights-panel">
            <div className="story-insights-heading">
              <div>
                <h2>Story activity</h2>
                <p>See who interacted with your moment.</p>
              </div>
              <button onClick={() => setInsightsOpen(false)}><X /></button>
            </div>

            <div className="story-insights-tabs">
              <button className={insightsTab === "viewers" ? "active" : ""}
                onClick={() => setInsightsTab("viewers")}>
                <Eye size={17} /> Viewers ({insights.viewers.length})
              </button>

              <button className={insightsTab === "likes" ? "active" : ""}
                onClick={() => setInsightsTab("likes")}>
                <Heart size={17} /> Likes ({insights.likes.length})
              </button>
            </div>

            <div className="story-insights-list">
              {insightsLoading ? (
                <p>Loading activity...</p>
              ) : (insights[insightsTab] || []).length === 0 ? (
                <p>No {insightsTab} yet.</p>
              ) : (
                
                insights[insightsTab].map(person => (
                  <div className="story-person" key={person._id}>
                    {person.avatar
                      ? <img src={person.avatar} alt="" />
                      : <span>{person.name?.charAt(0) || "?"}</span>}

                    <div>
                      <strong>{person.name || person.username}</strong>
                      <small>@{person.username}</small>
                    </div>

                    {insightsTab === "likes" && <Heart size={17} />}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

          {/* HIGHLIGHT PICKER */}
      {highlightOpen && (
        <div className="story-modal-overlay">
          <div className="story-upload-modal highlight-picker">

            <div className="story-modal-header">
              <div>
                <h2>Add to Highlight</h2>
                <p>Choose an existing Highlight or create a new one.</p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setHighlightOpen(false);
                  setHighlightTitle("");
                  setCreatingHighlight(false);
                }}
              >
                <X />
              </button>
            </div>

            {highlightLoading ? (
              <p className="highlight-loading">
                Loading your Highlights...
              </p>
            ) : (
              <>
                <div className="highlight-existing-list">

                  {highlights.map(item => (
                    <button
                      type="button"
                      className="highlight-existing-item"
                      key={item._id}
                      disabled={highlightSaving}
                      onClick={() => addToHighlight(item._id)}
                    >
                      <div className="highlight-existing-cover">
                        {item.cover ? (
                          <img src={item.cover} alt="" />
                        ) : (
                          <Sparkles size={22} />
                        )}
                      </div>

                      <span>{item.title}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    className="highlight-existing-item highlight-new-item"
                    disabled={highlightSaving}
                    onClick={() => {
                      setCreatingHighlight(true);
                      setHighlightTitle("");
                    }}
                  >
                    <div className="highlight-existing-cover">
                      <Plus size={25} />
                    </div>

                    <span>New</span>
                  </button>

                </div>

                {creatingHighlight && (
                  <div className="highlight-create-section">

                    <input
                      className="highlight-title-input"
                      type="text"
                      value={highlightTitle}
                      onChange={event =>
                        setHighlightTitle(event.target.value)
                      }
                      placeholder="Enter Highlight name"
                      maxLength={30}
                      autoFocus
                      disabled={highlightSaving}
                    />

                    <button
                      type="button"
                      className="story-publish-button"
                      disabled={
                        !highlightTitle.trim() || highlightSaving
                      }
                      onClick={() => addToHighlight()}
                    >
                      {highlightSaving
                        ? "Saving..."
                        : "Create Highlight"}
                    </button>

                  </div>
                )}
              </>
            )}

            {highlightSaving && (
              <p className="highlight-loading">
                Saving Story...
              </p>
            )}

          </div>
        </div>
      )}

    </div>
  );
}

export default Stories;