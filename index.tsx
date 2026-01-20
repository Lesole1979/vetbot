
import React, { useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { 
  GoogleGenAI, 
  Type 
} from "@google/genai";
import { 
  Heart, 
  Stethoscope, 
  BookOpen, 
  ShoppingBag, 
  Phone, 
  AlertTriangle, 
  Camera, 
  ArrowLeft,
  CheckCircle2, 
  ChevronRight, 
  Info,
  FileText,
  Upload,
  X,
  ArrowRight,
  ShieldCheck,
  Zap,
  MapPin,
  ExternalLink,
  Navigation,
  Home,
  LogOut,
  User,
  Mail,
  Lock,
  MailCheck
} from 'lucide-react';

// --- Firebase Initialization ---
import { initializeApp } from "firebase/app";
import { 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut,
  sendEmailVerification,
  User as FirebaseUser 
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyDP4W1x0mcIrG3ZMqHTQo46jPsPT4av5nQ",
  authDomain: "vetbot-ad4c5.firebaseapp.com",
  projectId: "vetbot-ad4c5",
  storageBucket: "vetbot-ad4c5.firebasestorage.app",
  messagingSenderId: "667319486978",
  appId: "1:667319486978:web:805650b5866544efd7751b"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// --- Constants & Types ---
const DIAGNOSIS_MODEL = 'gemini-3-flash-preview';
const MAPS_MODEL = 'gemini-2.5-flash';
const BOTSWANA_VET_CONTACT = "0800 600 700"; 

type SpeciesType = 'Cattle' | 'Sheep' | 'Goat' | 'Horse' | 'Dog' | 'Poultry';

interface Disease {
  id: string;
  name: string;
  species: SpeciesType[];
  symptoms: string[];
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  treatment: string;
  isNotifiable: boolean;
}

interface AIResult {
  likelyDiseases: string[];
  severity: string;
  explanation: string;
  recommendedActions: string[];
  vetRequired: boolean;
  isNotifiable: boolean;
  shopCategory: string;
}

interface NearbyClinic {
  title: string;
  uri: string;
}

const CAROUSEL_IMAGES = [
  { url: "https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&q=80&w=800", label: "Cattle" },
  { url: "https://images.unsplash.com/photo-1484557918186-7b4e571d9b12?auto=format&fit=crop&q=80&w=800", label: "Sheep" },
  { url: "https://images.unsplash.com/photo-1524024973431-2ad916746881?auto=format&fit=crop&q=80&w=800", label: "Goats" },
];

const DISEASE_LIBRARY: Disease[] = [
  { id: 'fmd', name: 'Foot and Mouth Disease (FMD)', species: ['Cattle', 'Sheep', 'Goat'], symptoms: ['Slobbering', 'Lameness', 'Blisters'], severity: 'Critical', treatment: 'Supportive care. Isolate.', isNotifiable: true },
  { id: 'anthrax', name: 'Anthrax', species: ['Cattle', 'Sheep', 'Horse'], symptoms: ['Sudden death', 'Bloody discharge'], severity: 'Critical', treatment: 'VET REQUIRED.', isNotifiable: true },
  { id: 'newcastle', name: 'Newcastle Disease', species: ['Poultry'], symptoms: ['Gasping', 'Twisting neck'], severity: 'High', treatment: 'Isolate. Vaccinate.', isNotifiable: true }
];

const SPECIES_LIST: { name: SpeciesType; img: string }[] = [
  { name: 'Cattle', img: 'https://images.unsplash.com/photo-1546445317-29f4545e9d53?auto=format&fit=crop&q=80&w=400' },
  { name: 'Sheep', img: 'https://images.unsplash.com/photo-1484557918186-7b4e571d9b12?auto=format&fit=crop&q=80&w=400' },
  { name: 'Goat', img: 'https://images.unsplash.com/photo-1524024973431-2ad916746881?auto=format&fit=crop&q=80&w=400' },
  { name: 'Horse', img: 'https://images.unsplash.com/photo-1553284965-83fd3e82fa5a?auto=format&fit=crop&q=80&w=400' },
  { name: 'Dog', img: 'https://images.unsplash.com/photo-1517849845537-4d257902454a?auto=format&fit=crop&q=80&w=400' },
  { name: 'Poultry', img: 'https://images.unsplash.com/photo-1548550023-2bdb3c5beed7?auto=format&fit=crop&q=80&w=400' },
];

const VetBotApp = () => {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isSignUp, setIsSignUp] = useState(false);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [showLanding, setShowLanding] = useState(true);
  const [activeTab, setActiveTab] = useState<'home' | 'diagnose' | 'shop' | 'help'>('home');
  const [selectedSpecies, setSelectedSpecies] = useState<SpeciesType | null>(null);
  const [selectedDisease, setSelectedDisease] = useState<Disease | null>(null);
  
  const [symptomsInput, setSymptomsInput] = useState('');
  const [aiResult, setAiResult] = useState<AIResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiImage, setAiImage] = useState<string | null>(null);
  const [prescriptionImage, setPrescriptionImage] = useState<string | null>(null);

  const [nearbyClinics, setNearbyClinics] = useState<NearbyClinic[]>([]);
  const [isSearchingClinics, setIsSearchingClinics] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user && user.emailVerified) {
        setCurrentUser(user);
        setNeedsVerification(false);
      } else if (user && !user.emailVerified) {
        // User is logged in but not verified
        signOut(auth);
        setNeedsVerification(true);
      } else {
        setCurrentUser(null);
      }
      setAuthLoading(false);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (showLanding && currentUser) {
      const timer = setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % CAROUSEL_IMAGES.length);
      }, 4000);
      return () => clearInterval(timer);
    }
  }, [showLanding, currentUser]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, authEmail, authPassword);
        await sendEmailVerification(userCredential.user);
        await signOut(auth); // Do NOT auto-login
        setNeedsVerification(true);
      } else {
        const userCredential = await signInWithEmailAndPassword(auth, authEmail, authPassword);
        if (!userCredential.user.emailVerified) {
          await signOut(auth);
          setNeedsVerification(true);
          setAuthError("Email not verified. Please check your inbox.");
        } else {
          setCurrentUser(userCredential.user);
          setNeedsVerification(false);
        }
      }
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setShowLanding(true);
    setCurrentUser(null);
  };

  const handleAIDiagnosis = async () => {
    if (!symptomsInput && !aiImage) return;
    setIsAnalyzing(true);
    setAiResult(null);
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
      const parts: any[] = [{ text: `JSON Analysis of symptoms: "${symptomsInput}". Botswana context.` }];
      if (aiImage) parts.push({ inlineData: { mimeType: 'image/jpeg', data: aiImage.split(',')[1] } });

      const response = await ai.models.generateContent({
        model: DIAGNOSIS_MODEL,
        contents: { parts },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              likelyDiseases: { type: Type.ARRAY, items: { type: Type.STRING } },
              severity: { type: Type.STRING },
              explanation: { type: Type.STRING },
              recommendedActions: { type: Type.ARRAY, items: { type: Type.STRING } },
              vetRequired: { type: Type.BOOLEAN },
              isNotifiable: { type: Type.BOOLEAN },
              shopCategory: { type: Type.STRING },
            },
            required: ["likelyDiseases", "severity", "explanation", "recommendedActions", "vetRequired", "isNotifiable", "shopCategory"]
          }
        },
      });
      setAiResult(JSON.parse(response.text || "{}"));
    } catch (error) { console.error(error); } finally { setIsAnalyzing(false); }
  };

  const fetchNearbyClinics = async () => {
    setIsSearchingClinics(true);
    setLocationError(null);
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const res = await ai.models.generateContent({
          model: MAPS_MODEL,
          contents: "Nearby vet clinics",
          config: { tools: [{ googleMaps: {} }], toolConfig: { retrievalConfig: { latLng: { latitude: pos.coords.latitude, longitude: pos.coords.longitude } } } }
        });
        const chunks = res.candidates?.[0]?.groundingMetadata?.groundingChunks;
        setNearbyClinics(chunks?.filter((c: any) => c.maps).map((c: any) => ({ title: c.maps.title, uri: c.maps.uri })) || []);
      } catch (e) { setLocationError("Service error."); } finally { setIsSearchingClinics(false); }
    }, () => { setLocationError("GPS denied."); setIsSearchingClinics(false); });
  };

  if (authLoading) {
    return <div className="min-h-screen flex items-center justify-center bg-white"><div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin"></div></div>;
  }

  // --- Verification Screen ---
  if (needsVerification) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 max-w-md mx-auto text-center">
        <div className="w-20 h-20 bg-amber-500 rounded-[2rem] flex items-center justify-center shadow-xl shadow-amber-100 mb-8 animate-in zoom-in-95">
          <MailCheck className="text-white" size={40} />
        </div>
        <h2 className="text-2xl font-black text-gray-900 mb-4 uppercase tracking-tighter">Check Your Email</h2>
        <p className="text-gray-500 font-medium mb-8">
          We've sent a verification link to your email address. Please check your inbox & verify, then log in.
        </p>
        <button 
          onClick={() => {
            setNeedsVerification(false);
            setIsSignUp(false);
            setAuthError("");
          }}
          className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg shadow-xl shadow-emerald-100 active:scale-95 transition-all"
        >
          GO TO LOGIN
        </button>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-8 max-w-md mx-auto">
        <div className="w-20 h-20 bg-emerald-600 rounded-[2rem] flex items-center justify-center shadow-xl shadow-emerald-100 mb-8 animate-in zoom-in-95">
          <Heart className="text-white" size={40} fill="currentColor" />
        </div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tighter mb-2">VETBOT</h1>
        <p className="text-gray-500 font-medium mb-12 text-center">Smart Animal Health for Botswana Farmers</p>
        
        <form onSubmit={handleAuth} className="w-full space-y-4 animate-in slide-in-from-bottom-4">
          <div className="relative">
            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="email" 
              placeholder="Email address"
              className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              required
            />
          </div>
          <div className="relative">
            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={18} />
            <input 
              type="password" 
              placeholder="Password"
              className="w-full pl-12 pr-4 py-4 bg-gray-50 border border-gray-100 rounded-2xl focus:ring-4 focus:ring-emerald-500/10 focus:border-emerald-500 outline-none transition-all"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              required
            />
          </div>
          {authError && <p className="text-xs text-red-500 font-bold px-2">{authError}</p>}
          <button className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg shadow-xl shadow-emerald-100 active:scale-95 transition-all">
            {isSignUp ? 'CREATE ACCOUNT' : 'SIGN IN'}
          </button>
        </form>

        <button 
          onClick={() => setIsSignUp(!isSignUp)}
          className="mt-8 text-xs font-black text-gray-400 uppercase tracking-widest hover:text-emerald-600 transition-colors"
        >
          {isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"}
        </button>
      </div>
    );
  }

  // --- Authenticated App UI ---
  const renderLandingPage = () => (
    <div className="fixed inset-0 z-[100] bg-white overflow-y-auto max-w-md mx-auto animate-in fade-in">
      <div className="relative h-[65vh] w-full overflow-hidden">
        {CAROUSEL_IMAGES.map((img, idx) => (
          <div key={idx} className={`absolute inset-0 transition-opacity duration-1000 ${idx === currentSlide ? 'opacity-100' : 'opacity-0'}`}>
            <img src={img.url} className="w-full h-full object-cover" alt={img.label} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent"></div>
          </div>
        ))}
        <div className="absolute top-8 left-6">
          <div className="flex items-center gap-2">
            <div className="w-10 h-10 bg-emerald-600 rounded-xl flex items-center justify-center shadow-lg"><Heart className="text-white" size={24} fill="currentColor" /></div>
            <span className="font-black text-2xl tracking-tighter text-white">VETBOT</span>
          </div>
        </div>
        <div className="absolute bottom-12 left-6 right-6">
          <p className="text-emerald-400 font-black text-xs uppercase tracking-[0.2em] mb-2">Livestock AI Botswana</p>
          <h1 className="text-4xl font-black text-white leading-none mb-4">Protecting Your <br /> <span className="text-emerald-500">Herd's Vitality</span></h1>
        </div>
      </div>
      <div className="p-8 space-y-8 bg-white rounded-t-[3rem] -mt-10 relative z-10">
        <button onClick={() => setShowLanding(false)} className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black text-lg flex items-center justify-center gap-3 shadow-xl active:scale-95 transition-all">
          OPEN DASHBOARD <ArrowRight />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAFAFA] text-gray-900 font-sans max-w-md mx-auto shadow-2xl relative overflow-x-hidden border-x border-gray-100">
      {showLanding && renderLandingPage()}
      <header className="sticky top-0 z-40 bg-white/90 backdrop-blur-xl px-6 py-5 flex justify-between items-center border-b border-gray-50">
        <div className="flex items-center gap-3 cursor-pointer group" onClick={() => setShowLanding(true)}>
          <div className="w-10 h-10 bg-gradient-to-br from-emerald-500 to-emerald-700 rounded-2xl flex items-center justify-center shadow-lg"><Heart className="text-white" size={22} fill="currentColor" /></div>
          <span className="font-black text-xl tracking-tighter uppercase">VETBOT</span>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleSignOut} className="p-3 bg-gray-50 rounded-full text-gray-400 hover:text-red-500 transition-all" title="Sign Out"><LogOut size={22} /></button>
          <div className="w-10 h-10 bg-emerald-50 rounded-full border-2 border-white shadow-sm flex items-center justify-center text-emerald-600"><User size={20} /></div>
        </div>
      </header>

      <main className="px-6 py-6 min-h-[calc(100vh-100px)]">
        {activeTab === 'home' && (
          selectedSpecies ? (
            selectedDisease ? (
              <div className="animate-in zoom-in-95">
                <button onClick={() => setSelectedDisease(null)} className="flex items-center gap-2 text-emerald-600 font-black text-[10px] uppercase mb-6"><ArrowLeft /> Back</button>
                <div className="bg-white rounded-[2.5rem] overflow-hidden shadow-sm border border-gray-100">
                  <div className={`p-8 ${selectedDisease.severity === 'Critical' ? 'bg-red-600' : 'bg-emerald-600'} text-white`}>
                    <h2 className="text-3xl font-black">{selectedDisease.name}</h2>
                  </div>
                  <div className="p-8 space-y-6">
                    <section><h4 className="font-black text-[10px] uppercase mb-3">Symptoms</h4><ul className="space-y-2">{selectedDisease.symptoms.map(s => <li key={s} className="text-sm text-gray-600">• {s}</li>)}</ul></section>
                    <section className="bg-emerald-50 p-6 rounded-3xl"><h4 className="font-black text-[10px] uppercase mb-3">Care</h4><p className="text-sm text-emerald-800">{selectedDisease.treatment}</p></section>
                  </div>
                </div>
              </div>
            ) : (
              <div className="animate-in slide-in-from-right-4">
                <button onClick={() => setSelectedSpecies(null)} className="flex items-center gap-2 text-emerald-600 font-black text-[10px] uppercase mb-6"><ArrowLeft /> All Species</button>
                <h2 className="text-2xl font-black mb-6">{selectedSpecies} Library</h2>
                <div className="space-y-4">
                  {DISEASE_LIBRARY.filter(d => d.species.includes(selectedSpecies)).map(d => (
                    <div key={d.id} onClick={() => setSelectedDisease(d)} className="p-5 bg-white rounded-2xl border flex justify-between items-center cursor-pointer">
                      <div><h3 className="font-black text-sm">{d.name}</h3></div><ChevronRight className="text-gray-300" />
                    </div>
                  ))}
                </div>
              </div>
            )
          ) : (
            <div className="animate-in slide-in-from-bottom-4">
              <div className="mb-6 p-6 bg-emerald-600 text-white rounded-[2.5rem] shadow-xl relative overflow-hidden">
                <h1 className="text-2xl font-black">Dumela, Farmer</h1>
                <p className="opacity-90 text-sm mt-1">{currentUser.email}</p>
              </div>
              <div className="grid grid-cols-2 gap-4 mb-8">
                {SPECIES_LIST.map((s) => (
                  <button key={s.name} onClick={() => setSelectedSpecies(s.name)} className="flex flex-col bg-white rounded-[2rem] border overflow-hidden hover:shadow-lg transition-all active:scale-95 group">
                    <img src={s.img} className="h-32 w-full object-cover" alt={s.name} />
                    <div className="py-4 font-black text-[11px] uppercase text-center">{s.name}</div>
                  </button>
                ))}
              </div>
            </div>
          )
        )}

        {activeTab === 'diagnose' && (
          <div className="animate-in fade-in">
            <h2 className="text-2xl font-black mb-2">AI Diagnostic</h2>
            <div className="bg-white p-6 rounded-[2.5rem] border mb-6 space-y-6">
              <textarea 
                className="w-full p-5 bg-gray-50 border rounded-2xl text-sm focus:border-emerald-500 outline-none" 
                placeholder="Describe symptoms..." 
                rows={4} value={symptomsInput} onChange={(e) => setSymptomsInput(e.target.value)}
              />
              <button onClick={handleAIDiagnosis} disabled={isAnalyzing} className="w-full py-5 bg-emerald-600 text-white rounded-2xl font-black shadow-xl disabled:opacity-50">
                {isAnalyzing ? "Processing..." : "ANALYZE"}
              </button>
            </div>
            {aiResult && <div className="p-8 bg-white border-2 border-emerald-100 rounded-[2.5rem] space-y-4">
              <h3 className="font-black uppercase">Result</h3>
              <p className="text-sm italic border-l-4 border-emerald-400 pl-4">{aiResult.explanation}</p>
            </div>}
          </div>
        )}

        {activeTab === 'shop' && (
          <div className="animate-in fade-in grid grid-cols-2 gap-4">
            {[{ name: 'Antibiotic', price: 'P280', icon: '💊' }, { name: 'Wound Spray', price: 'P120', icon: '🩹' }].map((item, i) => (
              <div key={i} className="bg-white border rounded-[2.5rem] p-6 shadow-sm">
                <div className="h-24 bg-gray-50 rounded-2xl mb-4 flex items-center justify-center text-4xl">{item.icon}</div>
                <h4 className="font-black text-xs mb-1">{item.name}</h4>
                <p className="text-emerald-700 font-black mb-4">{item.price}</p>
                <button className="w-full py-3 bg-gray-900 text-white rounded-xl text-[10px] font-black uppercase">Cart</button>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'help' && (
          <div className="animate-in fade-in space-y-6">
            <div className="bg-emerald-50 p-8 rounded-[2.5rem] border border-emerald-100">
              <h3 className="font-black uppercase text-xs mb-4">Clinic Discovery</h3>
              <button onClick={fetchNearbyClinics} disabled={isSearchingClinics} className="w-full py-4 bg-white border-2 border-emerald-200 rounded-2xl font-black text-emerald-700 text-xs">
                {isSearchingClinics ? "Searching..." : "LOCATE CLINICS"}
              </button>
              {nearbyClinics.map((c, i) => <a key={i} href={c.uri} className="block mt-2 p-4 bg-white border rounded-2xl text-xs font-black">{c.title}</a>)}
            </div>
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-white/95 backdrop-blur-xl border-t px-8 py-4 pb-10 flex justify-between items-center z-50">
        <NavButton active={activeTab === 'home'} icon={<BookOpen size={24} />} label="Library" onClick={() => setActiveTab('home')} />
        <NavButton active={activeTab === 'diagnose'} icon={<Stethoscope size={24} />} label="Diagnose" onClick={() => setActiveTab('diagnose')} />
        <NavButton active={activeTab === 'shop'} icon={<ShoppingBag size={24} />} label="Supplies" onClick={() => setActiveTab('shop')} />
        <NavButton active={activeTab === 'help'} icon={<Navigation size={24} />} label="Clinics" onClick={() => setActiveTab('help')} />
      </nav>
    </div>
  );
};

const NavButton = ({ active, icon, label, onClick }: any) => (
  <button onClick={onClick} className={`flex flex-col items-center gap-2 transition-all ${active ? 'text-emerald-600 scale-110' : 'text-gray-300'}`}>
    {icon}
    <span className={`text-[9px] font-black uppercase tracking-widest leading-none ${active ? 'opacity-100' : 'opacity-0'}`}>{label}</span>
  </button>
);

const container = document.getElementById('root');
if (container) {
  const root = (window as any)._vetBotRoot || createRoot(container);
  (window as any)._vetBotRoot = root;
  root.render(<VetBotApp />);
}
