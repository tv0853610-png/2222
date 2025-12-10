import React, { useState, useEffect, useRef } from 'react';
import Webcam from 'react-webcam';
import { sendMessageToGemini, generateTreeImage } from '../../services/geminiService';
import { initializeGestureRecognizer, predictGesture } from '../../services/visionService';
import { TreeState, ChatMessage, ImageSize, PolaroidData, HandGesture } from '../../types';
import { CONFIG } from '../../constants';
import * as THREE from 'three';

interface OverlayProps {
  treeState: TreeState;
  setTreeState: (s: TreeState) => void;
  polaroids: PolaroidData[]; // Added prop
  setPolaroids: React.Dispatch<React.SetStateAction<PolaroidData[]>>;
  setHandGesture: (g: HandGesture) => void;
  
  selectedPolaroidId: string | null;
  setSelectedPolaroidId: (id: string | null) => void;
  updatePolaroidImage: (id: string, url: string) => void;
}

export const Overlay: React.FC<OverlayProps> = ({ 
    treeState, setTreeState, polaroids, setPolaroids, setHandGesture,
    selectedPolaroidId, setSelectedPolaroidId, updatePolaroidImage
}) => {
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const webcamRef = useRef<Webcam>(null);
  const requestRef = useRef<number>(0);

  const [genImgPrompt, setGenImgPrompt] = useState('');
  const [genImgSize, setGenImgSize] = useState<ImageSize>(ImageSize.SIZE_1K);
  const [genLoading, setGenLoading] = useState(false);

  // Gesture State & Refs
  const [lastViewedIndex, setLastViewedIndex] = useState(-1);
  const gestureCooldown = useRef(0);
  
  // Refs to access latest state inside animation loop without stale closures
  const polaroidsRef = useRef<PolaroidData[]>(polaroids);
  const selectedPolaroidIdRef = useRef<string | null>(null);

  // File Upload Ref
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync refs with props
  useEffect(() => {
    polaroidsRef.current = polaroids;
  }, [polaroids]);
  
  useEffect(() => {
      selectedPolaroidIdRef.current = selectedPolaroidId;
  }, [selectedPolaroidId]);

  // Chat Handler
  const handleSendChat = async () => {
    if (!inputText.trim()) return;
    const userMsg = { role: 'user' as const, text: inputText };
    setMessages(prev => [...prev, userMsg]);
    setInputText('');
    setLoading(true);

    const response = await sendMessageToGemini(userMsg.text);
    setMessages(prev => [...prev, { role: 'model', text: response }]);
    setLoading(false);
  };

  // Image Gen Handler (New Decoration)
  const handleGenerateDecoration = async () => {
    if (!genImgPrompt.trim()) return;
    setGenLoading(true);
    try {
        const base64 = await generateTreeImage(genImgPrompt, genImgSize);
        
        if (selectedPolaroidId) {
            updatePolaroidImage(selectedPolaroidId, base64);
            setSelectedPolaroidId(null);
        } else {
            setPolaroids(prev => [...prev, {
                id: THREE.MathUtils.generateUUID(),
                textureUrl: base64,
                position: [0, 0, 5], 
                rotation: [0, 0, 0],
                chaosPosition: [0, 10, 0]
            }]);
        }
        setGenImgPrompt('');
    } catch (e) {
        alert("Failed to craft your luxury decoration. The gold leaf supply is low.");
    }
    setGenLoading(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && selectedPolaroidId) {
        const reader = new FileReader();
        reader.onload = (ev) => {
            if (ev.target?.result) {
                updatePolaroidImage(selectedPolaroidId, ev.target.result as string);
                setSelectedPolaroidId(null);
            }
        };
        reader.readAsDataURL(file);
    }
  };

  // Vision Loop
  const animate = () => {
    if (webcamRef.current && webcamRef.current.video && webcamRef.current.video.readyState === 4) {
      const gestureData = predictGesture(webcamRef.current.video);
      setHandGesture(gestureData);
      
      const now = Date.now();
      if (now > gestureCooldown.current) {
          
          // PINCH: View Photo / Next Photo
          if (gestureData.gesture === "Pinch") {
              if (!selectedPolaroidIdRef.current) {
                  const list = polaroidsRef.current;
                  if (list.length > 0) {
                      setLastViewedIndex(prev => {
                          const nextIndex = (prev + 1) % list.length;
                          setSelectedPolaroidId(list[nextIndex].id);
                          return nextIndex;
                      });
                      gestureCooldown.current = now + 1500; 
                  }
              }
          }
          
          // OPEN PALM: Exit View / Unleash Chaos
          else if (gestureData.gesture === "Open_Palm") {
              if (selectedPolaroidIdRef.current) {
                  setSelectedPolaroidId(null);
                  gestureCooldown.current = now + 1000;
              } else {
                  setTreeState(TreeState.CHAOS);
              }
          }
          
          // CLOSED FIST: Form Tree (Only if not viewing)
          else if (gestureData.gesture === "Closed_Fist") {
              if (!selectedPolaroidIdRef.current) {
                  setTreeState(TreeState.FORMED);
              }
          }
      }
    }
    requestRef.current = requestAnimationFrame(animate);
  };

  const startCamera = async () => {
    await initializeGestureRecognizer();
    setCameraEnabled(true);
  };

  useEffect(() => {
    if (cameraEnabled) {
      requestRef.current = requestAnimationFrame(animate);
    }
    return () => cancelAnimationFrame(requestRef.current!);
  }, [cameraEnabled]);

  return (
    <div className="absolute inset-0 pointer-events-none z-10 flex flex-col justify-between p-6">
      
      {/* Hidden File Input */}
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        accept="image/*" 
        style={{ display: 'none' }} 
      />

      {/* Header */}
      <header className="pointer-events-auto flex justify-between items-start">
        <div>
           <h1 className="text-4xl text-yellow-400 font-bold tracking-widest uppercase drop-shadow-md">Grand Luxury</h1>
           <h2 className="text-xl text-emerald-300 italic">Interactive Christmas Tree</h2>
        </div>
        
        <div className="flex flex-col items-end gap-2">
            {!cameraEnabled ? (
                <button 
                  onClick={startCamera}
                  className="bg-yellow-600 hover:bg-yellow-500 text-white font-bold py-2 px-4 rounded border-2 border-yellow-300 shadow-[0_0_15px_rgba(255,215,0,0.5)] transition-all"
                >
                  Enable Hand Gestures
                </button>
            ) : (
                <div className="relative w-32 h-24 border-2 border-yellow-500 rounded overflow-hidden">
                    <Webcam 
                        ref={webcamRef} 
                        className="w-full h-full object-cover transform scale-x-[-1]" 
                        mirrored={false}
                        screenshotFormat="image/jpeg"
                        videoConstraints={{ width: 320, height: 240 }}
                    />
                    <div className="absolute bottom-0 w-full bg-black/50 text-[9px] text-center text-white leading-tight p-1">
                        Pinch: View/Next Photo<br/>
                        Open: Exit/Chaos | Fist: Form
                    </div>
                </div>
            )}
        </div>
      </header>

      {/* Edit Mode Modal */}
      {selectedPolaroidId && (
          <div className="pointer-events-auto absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 bg-black/90 border-2 border-yellow-500 p-8 rounded-lg flex flex-col items-center gap-4 shadow-[0_0_50px_rgba(255,215,0,0.3)] w-96">
              <h3 className="text-2xl text-yellow-500 font-serif">Edit Luxury Memory</h3>
              <p className="text-gray-300 text-center text-sm">Update this memory with a personal photo or generate a new golden masterpiece.</p>
              
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-2 bg-emerald-800 hover:bg-emerald-700 text-white border border-emerald-500 rounded uppercase tracking-wider"
              >
                Upload Photo
              </button>
              
              <div className="w-full border-t border-gray-700 my-2"></div>
              
              <div className="w-full flex flex-col gap-2">
                  <input 
                    type="text" 
                    value={genImgPrompt}
                    onChange={(e) => setGenImgPrompt(e.target.value)}
                    placeholder="Describe new image..."
                    className="bg-gray-800 border border-gray-600 p-2 text-white text-sm rounded focus:border-yellow-500 outline-none"
                  />
                  <button 
                    onClick={handleGenerateDecoration}
                    disabled={genLoading}
                    className="w-full py-2 bg-gradient-to-r from-yellow-700 to-yellow-500 text-black font-bold rounded uppercase tracking-wider hover:brightness-110 disabled:opacity-50"
                  >
                    {genLoading ? 'Minting...' : 'Generate Replacement'}
                  </button>
              </div>

              <button 
                onClick={() => setSelectedPolaroidId(null)}
                className="mt-4 text-gray-500 hover:text-white text-sm underline"
              >
                Close (or Open Palm)
              </button>
          </div>
      )}

      {/* Center Controls (Fallback if no camera) */}
      <div className="pointer-events-auto self-center flex gap-4">
        {!cameraEnabled && (
            <>
                <button onClick={() => setTreeState(TreeState.CHAOS)} className={`px-6 py-2 rounded-full border border-yellow-500 transition-all ${treeState === TreeState.CHAOS ? 'bg-yellow-500 text-black' : 'bg-black/40 text-yellow-500'}`}>
                    UNLEASH CHAOS
                </button>
                <button onClick={() => setTreeState(TreeState.FORMED)} className={`px-6 py-2 rounded-full border border-emerald-500 transition-all ${treeState === TreeState.FORMED ? 'bg-emerald-600 text-white' : 'bg-black/40 text-emerald-500'}`}>
                    FORM TREE
                </button>
            </>
        )}
      </div>

      {/* Footer / Chat / Generator */}
      <footer className="pointer-events-auto flex justify-between items-end w-full">
        
        {/* Generator (Only show if not in edit mode) */}
        {!selectedPolaroidId && (
            <div className="bg-black/80 backdrop-blur-md p-4 rounded-lg border border-yellow-900/50 w-80 text-white">
                <h3 className="serif text-yellow-500 mb-2">Craft New Decoration</h3>
                <div className="flex gap-2 mb-2">
                    <input 
                        type="text" 
                        value={genImgPrompt}
                        onChange={(e) => setGenImgPrompt(e.target.value)}
                        placeholder="E.g. Golden Trump Tower..."
                        className="bg-gray-900 border border-gray-700 rounded px-2 py-1 text-sm w-full focus:outline-none focus:border-yellow-500"
                    />
                </div>
                <div className="flex justify-between items-center">
                    <select 
                        value={genImgSize} 
                        onChange={(e) => setGenImgSize(e.target.value as ImageSize)}
                        className="bg-gray-900 text-xs text-gray-300 border border-gray-700 rounded px-1 py-1"
                    >
                        <option value={ImageSize.SIZE_1K}>1K Resolution</option>
                        <option value={ImageSize.SIZE_2K}>2K High Def</option>
                        <option value={ImageSize.SIZE_4K}>4K Ultra Lux</option>
                    </select>
                    <button 
                        onClick={handleGenerateDecoration} 
                        disabled={genLoading}
                        className="text-xs bg-gradient-to-r from-yellow-600 to-yellow-400 text-black font-bold px-3 py-1 rounded hover:opacity-90 disabled:opacity-50"
                    >
                        {genLoading ? 'Minting...' : 'Generate'}
                    </button>
                </div>
            </div>
        )}

        {/* Chat Toggle */}
        <div className="relative">
            {chatOpen && (
                <div className="absolute bottom-16 right-0 w-80 bg-black/90 border border-emerald-900 rounded-lg overflow-hidden flex flex-col h-96 shadow-2xl">
                    <div className="bg-emerald-900/50 p-3 border-b border-emerald-800">
                        <span className="text-yellow-400 font-serif">Concierge AI</span>
                    </div>
                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {messages.map((m, i) => (
                            <div key={i} className={`p-2 rounded text-sm ${m.role === 'user' ? 'bg-gray-700 self-end ml-8' : 'bg-emerald-900/40 text-yellow-100 self-start mr-8 border border-yellow-900/30'}`}>
                                {m.text}
                            </div>
                        ))}
                        {loading && <div className="text-xs text-gray-500 animate-pulse">Thinking...</div>}
                    </div>
                    <div className="p-2 bg-black border-t border-gray-800 flex">
                        <input 
                            className="flex-1 bg-transparent text-white text-sm outline-none px-2"
                            placeholder="Ask the concierge..."
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                        />
                        <button onClick={handleSendChat} className="text-yellow-500 hover:text-white">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" /></svg>
                        </button>
                    </div>
                </div>
            )}
            <button 
                onClick={() => setChatOpen(!chatOpen)}
                className="bg-emerald-700 hover:bg-emerald-600 text-white rounded-full p-4 shadow-lg border-2 border-yellow-500"
            >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" /></svg>
            </button>
        </div>
      </footer>
    </div>
  );
};