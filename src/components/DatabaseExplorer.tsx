import React, { useState, useEffect } from 'react';
import { 
  Database, 
  ExternalLink, 
  RefreshCw, 
  Search, 
  Copy, 
  Check, 
  Layers, 
  ShieldCheck, 
  ChevronRight, 
  Table, 
  Code, 
  AlertCircle,
  Folder,
  FileJson,
  Plus
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../firebase/config';
import firebaseConfig from '../../firebase-applet-config.json';
import { useMovies } from '../context/MovieContext';

interface DocumentRecord {
  id: string;
  data: Record<string, any>;
}

export const DatabaseExplorer: React.FC = () => {
  const { deleteAllMovies } = useMovies();

  const [activeCollection, setActiveCollection] = useState<string>('movies');
  const [customPath, setCustomPath] = useState<string>('');
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<DocumentRecord | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'json' | 'table'>('table');
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const consoleUrl = `https://console.firebase.google.com/project/${firebaseConfig.projectId}/firestore/databases/${firebaseConfig.firestoreDatabaseId}/data`;

  const standardCollections = [
    { id: 'movies', name: 'movies', desc: 'Curated sacred music catalog, streaming URLs & metadata' },
    { id: 'users', name: 'users', desc: 'Registered user profiles, roles & permissions' },
    { id: 'recommendations', name: 'recommendations', desc: 'Community sacred music reviews and like tallies' },
    { id: 'admins', name: 'admins', desc: 'RBAC administrative grant records' },
  ];

  const fetchCollectionDocs = async (collPath: string) => {
    setLoading(true);
    setError(null);
    setSelectedDoc(null);
    try {
      const collRef = collection(db, collPath);
      const snapshot = await getDocs(collRef);
      const docs: DocumentRecord[] = [];
      snapshot.forEach(docSnap => {
        docs.push({
          id: docSnap.id,
          data: docSnap.data()
        });
      });
      setDocuments(docs);
      if (docs.length > 0) {
        setSelectedDoc(docs[0]);
      }
    } catch (err: any) {
      console.warn('Firestore fetchCollectionDocs error:', err);
      setError(err?.message || 'Failed to read documents from Firestore path.');
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCollectionDocs(activeCollection);
  }, [activeCollection]);

  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearMovies = async () => {
    setSyncStatus('Deleting all tracks from Firestore & Server Store...');
    try {
      await deleteAllMovies();
      setSyncStatus('All tracks deleted successfully!');
      fetchCollectionDocs(activeCollection);
      setTimeout(() => setSyncStatus(null), 3000);
    } catch (e: any) {
      setSyncStatus(`Delete error: ${e.message}`);
    }
  };

  const filteredDocs = documents.filter(d => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return d.id.toLowerCase().includes(q) || JSON.stringify(d.data).toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6">
      
      {/* Firebase Cloud Console Banner */}
      <div className="bg-gradient-to-r from-blue-950/40 via-[#121824] to-indigo-950/40 border border-blue-500/20 rounded-3xl p-6 sm:p-7 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-400">
              <Database className="w-4 h-4" />
              <span>Cloud Firestore Database</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] border border-emerald-500/30 font-semibold">
                Connected & Live
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2">
              <span>Firebase Database Console & Inspector</span>
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-400 pt-1">
              <span>Project ID: <strong className="text-zinc-200 font-mono">{firebaseConfig.projectId}</strong></span>
              <span className="hidden sm:inline text-zinc-600">|</span>
              <span>Database Instance: <strong className="text-blue-300 font-mono">{firebaseConfig.firestoreDatabaseId}</strong></span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <a
              href={consoleUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs sm:text-sm flex items-center gap-2 shadow-lg shadow-blue-950/50 transition-all hover:scale-[1.02] active:scale-95"
            >
              <span>Open in Firebase Console</span>
              <ExternalLink className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      {/* Database Navigation & Explorer Panel */}
      <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 space-y-6 shadow-xl">
        
        {/* Collection Selector Tabs */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-red-500" />
              <span>Select Firestore Collection</span>
            </h3>
            <p className="text-xs text-zinc-400">Browse live documents, schemas, and fields in real time</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => fetchCollectionDocs(activeCollection)}
              disabled={loading}
              className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-300 flex items-center gap-1.5 transition-colors border border-white/10 disabled:opacity-50"
              title="Refresh Firestore documents"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            {activeCollection === 'movies' && documents.length > 0 && (
              <button
                onClick={handleClearMovies}
                className="px-3 py-1.5 rounded-xl bg-red-600/20 hover:bg-red-600/30 text-xs font-semibold text-red-300 flex items-center gap-1.5 transition-colors border border-red-500/30"
                title="Delete all tracks from Firestore"
              >
                <span>Delete All Tracks</span>
              </button>
            )}
          </div>
        </div>

        {syncStatus && (
          <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-medium">
            {syncStatus}
          </div>
        )}

        {/* Collection Pills */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {standardCollections.map((col) => {
            const isSelected = activeCollection === col.id;
            return (
              <button
                key={col.id}
                onClick={() => {
                  setActiveCollection(col.id);
                  setCustomPath('');
                }}
                className={`p-3.5 rounded-2xl border text-left transition-all ${
                  isSelected
                    ? 'bg-red-600/20 border-red-500 text-white shadow-lg shadow-red-950/30'
                    : 'bg-white/5 hover:bg-white/10 border-white/5 text-zinc-300'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="font-mono text-xs font-bold text-red-400">/{col.name}</span>
                  <Folder className="w-3.5 h-3.5 text-zinc-500" />
                </div>
                <p className="text-[11px] text-zinc-400 line-clamp-1">{col.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Custom Path Input (For exploring subcollections like users/{userId}/watchlist) */}
        <div className="flex items-center gap-2 pt-1">
          <div className="relative flex-1">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-500">
              Path:
            </span>
            <input
              type="text"
              value={customPath}
              onChange={(e) => setCustomPath(e.target.value)}
              placeholder="e.g. users/{userId}/watchlist or users/{userId}/watchHistory"
              className="w-full pl-14 pr-4 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500 font-mono"
            />
          </div>
          <button
            onClick={() => {
              if (customPath.trim()) {
                setActiveCollection(customPath.trim());
              }
            }}
            disabled={!customPath.trim()}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-bold text-white rounded-xl transition-colors"
          >
            Explore Path
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Search & Layout toggle */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Filter in /${activeCollection}... (${filteredDocs.length} items)`}
              className="w-full pl-9 pr-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-red-500"
            />
          </div>

          <div className="flex items-center gap-1.5 self-end sm:self-auto">
            <button
              onClick={() => setViewMode('table')}
              className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'table' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
              }`}
              title="Table View"
            >
              <Table className="w-3.5 h-3.5" />
              <span>Fields</span>
            </button>
            <button
              onClick={() => setViewMode('json')}
              className={`p-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                viewMode === 'json' ? 'bg-white/15 text-white' : 'text-zinc-400 hover:text-white'
              }`}
              title="Raw JSON View"
            >
              <Code className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
          </div>
        </div>

        {/* Master-Detail Document Explorer */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-2 min-h-[420px]">
          
          {/* Document List (Left 4 cols) */}
          <div className="md:col-span-4 bg-black/30 border border-white/10 rounded-2xl p-3 flex flex-col space-y-2 max-h-[500px] overflow-y-auto">
            <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 px-2 py-1 flex items-center justify-between">
              <span>Documents ({filteredDocs.length})</span>
              <span className="text-[10px] text-zinc-500 font-mono">path: /{activeCollection}</span>
            </div>

            {loading ? (
              <div className="flex-1 flex items-center justify-center text-xs text-zinc-500 py-12">
                <RefreshCw className="w-4 h-4 animate-spin mr-2" />
                Loading documents...
              </div>
            ) : filteredDocs.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-6 text-xs text-zinc-500 space-y-2">
                <FileJson className="w-8 h-8 text-zinc-600" />
                <p>No documents found in this collection.</p>
              </div>
            ) : (
              filteredDocs.map((doc) => {
                const isSelected = selectedDoc?.id === doc.id;
                const title = doc.data.title || doc.data.movieTitle || doc.data.displayName || doc.data.email || doc.id;
                return (
                  <button
                    key={doc.id}
                    onClick={() => setSelectedDoc(doc)}
                    className={`w-full p-2.5 rounded-xl text-left transition-all border flex items-center justify-between ${
                      isSelected
                        ? 'bg-red-600/20 border-red-500/60 text-white'
                        : 'bg-white/[0.02] hover:bg-white/[0.06] border-white/5 text-zinc-300'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold truncate text-white">
                        {title}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-400 truncate">
                        ID: {doc.id}
                      </div>
                    </div>
                    <ChevronRight className={`w-3.5 h-3.5 shrink-0 ml-2 ${isSelected ? 'text-red-400' : 'text-zinc-600'}`} />
                  </button>
                );
              })
            )}
          </div>

          {/* Document Inspector (Right 8 cols) */}
          <div className="md:col-span-8 bg-black/40 border border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col max-h-[500px] overflow-hidden">
            {selectedDoc ? (
              <div className="flex-1 flex flex-col min-h-0 space-y-4">
                
                {/* Selected Doc Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div className="min-w-0">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-red-400">Document Inspector</span>
                    <h4 className="text-sm font-bold text-white font-mono truncate">
                      /{activeCollection}/{selectedDoc.id}
                    </h4>
                  </div>

                  <button
                    onClick={() => handleCopy(JSON.stringify(selectedDoc.data, null, 2), selectedDoc.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-zinc-200 flex items-center gap-1.5 self-start sm:self-auto shrink-0 transition-colors"
                  >
                    {copiedId === selectedDoc.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-300">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy JSON</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Body: Table or JSON */}
                <div className="flex-1 overflow-y-auto pr-1">
                  {viewMode === 'table' ? (
                    <div className="border border-white/10 rounded-xl overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-white/5 border-b border-white/10 text-zinc-400 uppercase text-[10px]">
                          <tr>
                            <th className="py-2 px-3 font-semibold w-1/3">Field Name</th>
                            <th className="py-2 px-3 font-semibold w-1/6">Type</th>
                            <th className="py-2 px-3 font-semibold">Value</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {Object.entries(selectedDoc.data).map(([key, value]) => {
                            const valType = Array.isArray(value) ? 'array' : typeof value;
                            let renderedVal = String(value);
                            if (typeof value === 'object' && value !== null) {
                              renderedVal = JSON.stringify(value);
                            }
                            return (
                              <tr key={key} className="hover:bg-white/[0.02]">
                                <td className="py-2 px-3 font-mono font-semibold text-red-300">
                                  {key}
                                </td>
                                <td className="py-2 px-3 text-[11px] text-zinc-400 font-mono">
                                  {valType}
                                </td>
                                <td className="py-2 px-3 font-mono text-zinc-300 break-all text-[11px]">
                                  {renderedVal}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <pre className="p-4 bg-black/60 border border-white/10 rounded-xl text-xs font-mono text-emerald-400 overflow-x-auto whitespace-pre leading-relaxed">
                      {JSON.stringify(selectedDoc.data, null, 2)}
                    </pre>
                  )}
                </div>

              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-xs text-zinc-500 space-y-2">
                <Database className="w-8 h-8 text-zinc-600" />
                <p>Select a document on the left to inspect its fields and schema payload.</p>
              </div>
            )}
          </div>

        </div>

      </div>

      {/* Database Schema Reference & Firestore Security Rules Status */}
      <div className="bg-[#121824] border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
          <ShieldCheck className="w-4 h-4" />
          <span>Security & Data Governance</span>
        </div>
        <h3 className="text-base font-bold text-white">Active Firestore Collections & Rules Architecture</h3>
        <p className="text-xs text-zinc-400">
          All data operations are strictly guarded by Firestore Security Rules with Attribute-Based Access Control (ABAC):
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
          <div className="p-3.5 bg-black/30 border border-white/5 rounded-xl space-y-1">
            <span className="font-mono text-red-400 font-bold">/movies/{'{movieId}'}</span>
            <p className="text-zinc-400 text-[11px]">
              Publicly readable by all viewers. Content uploads, edits, and deletions strictly restricted to verified administrators.
            </p>
          </div>
          <div className="p-3.5 bg-black/30 border border-white/5 rounded-xl space-y-1">
            <span className="font-mono text-red-400 font-bold">/users/{'{userId}'}/watchlist/{'{itemId}'}</span>
            <p className="text-zinc-400 text-[11px]">
              Strict owner isolation. Viewers can only view, add, or remove their own saved watchlist entries.
            </p>
          </div>
          <div className="p-3.5 bg-black/30 border border-white/5 rounded-xl space-y-1">
            <span className="font-mono text-red-400 font-bold">/users/{'{userId}'}/watchHistory/{'{historyId}'}</span>
            <p className="text-zinc-400 text-[11px]">
              Owner-only streaming history. Powers the live personalized recommendation engine and "Jump Back In" shelf.
            </p>
          </div>
          <div className="p-3.5 bg-black/30 border border-white/5 rounded-xl space-y-1">
            <span className="font-mono text-red-400 font-bold">/recommendations/{'{recId}'}</span>
            <p className="text-zinc-400 text-[11px]">
              Public community feed. Authenticated listeners can publish sacred song recommendations and increment like tallies.
            </p>
          </div>
        </div>
      </div>

    </div>
  );
};
