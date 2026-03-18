import React, { useState, useRef, useCallback } from 'react';
import { Settings, Upload, FileImage, Download, Trash2, CheckCircle, Loader2, FileArchive, AlertCircle, ArrowRight } from 'lucide-react';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';
import { motion, AnimatePresence } from 'motion/react';

interface ImageFile {
  id: string;
  originalFile: File;
  webpBlob: Blob | null;
  status: 'idle' | 'converting' | 'done' | 'error';
  originalSize: number;
  newSize: number | null;
  previewUrl: string;
  webpPreviewUrl?: string;
  errorMessage?: string;
  customName?: string;
}

interface Settings {
  quality: number;
  lossless: boolean;
  prefix: string;
  suffix: string;
  useSequence: boolean;
  sequenceStart: number;
}

export default function ImageConverter() {
  const [files, setFiles] = useState<ImageFile[]>([]);
  const [settings, setSettings] = useState<Settings>({ 
    quality: 0.8,
    lossless: false,
    prefix: '',
    suffix: '',
    useSequence: false,
    sequenceStart: 1
  });
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (newFiles: FileList | File[]) => {
    const validFiles = Array.from(newFiles).filter(file => 
      file.type === 'image/jpeg' || file.type === 'image/jpg' || file.type === 'image/png'
    );

    const newImageFiles: ImageFile[] = validFiles.map(file => ({
      id: Math.random().toString(36).substring(7),
      originalFile: file,
      webpBlob: null,
      status: 'idle',
      originalSize: file.size,
      newSize: null,
      previewUrl: URL.createObjectURL(file),
      customName: file.name.replace(/\.(jpg|jpeg|png)$/i, '')
    }));

    setFiles(prev => [...prev, ...newImageFiles]);
  };

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  }, []);

  const convertToWebp = async (file: ImageFile): Promise<Blob> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context not available'));
          return;
        }
        ctx.drawImage(img, 0, 0);
        
        try {
          canvas.toBlob(
            (blob) => {
              if (blob) {
                resolve(blob);
              } else {
                reject(new Error('Conversion Failed: Image too large or corrupted'));
              }
            },
            'image/webp',
            settings.lossless ? 1 : settings.quality
          );
        } catch (err) {
          reject(new Error(err instanceof Error ? err.message : 'Unknown conversion error'));
        }
      };
      img.onerror = () => reject(new Error('Failed to load image for conversion. File might be corrupted.'));
      img.src = file.previewUrl;
    });
  };

  const convertSingle = async (id: string) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, status: 'converting', errorMessage: undefined } : f));
    
    const fileToConvert = files.find(f => f.id === id);
    if (!fileToConvert) return;

    try {
      const webpBlob = await convertToWebp(fileToConvert);
      const webpPreviewUrl = URL.createObjectURL(webpBlob);
      setFiles(prev => prev.map(f => f.id === id ? { 
        ...f, 
        status: 'done', 
        webpBlob, 
        newSize: webpBlob.size,
        webpPreviewUrl
      } : f));
    } catch (error) {
      console.error(error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      setFiles(prev => prev.map(f => f.id === id ? { ...f, status: 'error', errorMessage } : f));
    }
  };

  const convertAll = async () => {
    const idleFiles = files.filter(f => f.status === 'idle' || f.status === 'error');
    for (const file of idleFiles) {
      await convertSingle(file.id);
    }
  };

  const generateFileName = (file: ImageFile, index: number) => {
    let baseName = file.customName || file.originalFile.name.replace(/\.(jpg|jpeg|png)$/i, '');
    let finalName = baseName;

    if (settings.prefix) finalName = `${settings.prefix}${finalName}`;
    if (settings.suffix) finalName = `${finalName}${settings.suffix}`;
    if (settings.useSequence) {
      const seq = (settings.sequenceStart + index).toString().padStart(3, '0');
      finalName = `${finalName}_${seq}`;
    }

    return `${finalName}.webp`;
  };

  const downloadSingle = (file: ImageFile) => {
    if (!file.webpBlob) return;
    const index = files.findIndex(f => f.id === file.id);
    const newName = generateFileName(file, index);
    saveAs(file.webpBlob, newName);
  };

  const downloadAllZip = async () => {
    const doneFiles = files.filter(f => f.status === 'done' && f.webpBlob);
    if (doneFiles.length === 0) return;

    const zip = new JSZip();
    doneFiles.forEach((file) => {
      const index = files.findIndex(f => f.id === file.id);
      const newName = generateFileName(file, index);
      zip.file(newName, file.webpBlob!);
    });

    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, 'converted_images.zip');
  };

  const removeFile = (id: string) => {
    setFiles(prev => {
      const newFiles = prev.filter(f => f.id !== id);
      const removedFile = prev.find(f => f.id === id);
      if (removedFile) {
        URL.revokeObjectURL(removedFile.previewUrl);
        if (removedFile.webpPreviewUrl) {
          URL.revokeObjectURL(removedFile.webpPreviewUrl);
        }
      }
      return newFiles;
    });
  };

  const clearAll = () => {
    files.forEach(file => {
      URL.revokeObjectURL(file.previewUrl);
      if (file.webpPreviewUrl) {
        URL.revokeObjectURL(file.webpPreviewUrl);
      }
    });
    setFiles([]);
  };

  const updateCustomName = (id: string, newName: string) => {
    setFiles(prev => prev.map(f => f.id === id ? { ...f, customName: newName } : f));
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="pb-20">
      {/* Header */}
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600 p-2 rounded-lg">
              <FileImage className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">Image to WebP Converter</h1>
          </div>
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-full transition-colors"
            title="Global Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Dropzone */}
        <div
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
          onClick={() => fileInputRef.current?.click()}
          className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all duration-200 ${
            isDragging 
              ? 'border-indigo-500 bg-indigo-50/50' 
              : 'border-zinc-300 hover:border-indigo-400 hover:bg-zinc-50 bg-white'
          }`}
        >
          <input
            type="file"
            ref={fileInputRef}
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
            className="hidden"
            multiple
            accept="image/jpeg, image/jpg, image/png"
          />
          <div className="mx-auto w-16 h-16 mb-4 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center">
            <Upload className="w-8 h-8" />
          </div>
          <h3 className="text-lg font-medium text-zinc-900 mb-1">Drag & drop your images here</h3>
          <p className="text-sm text-zinc-500">or click to browse from your computer</p>
        </div>

        {/* Actions */}
        {files.length > 0 && (
          <div className="mt-8 flex flex-wrap items-center justify-between gap-4 bg-white p-4 rounded-xl border border-zinc-200 shadow-sm">
            <div className="text-sm font-medium text-zinc-600">
              {files.length} file{files.length !== 1 ? 's' : ''} uploaded
            </div>
            <div className="flex space-x-3">
              <button
                onClick={clearAll}
                className="px-4 py-2 bg-red-50 text-red-600 text-sm font-medium rounded-lg hover:bg-red-100 transition-colors shadow-sm flex items-center"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Clear All
              </button>
              <button
                onClick={convertAll}
                disabled={files.every(f => f.status === 'done')}
                className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm flex items-center"
              >
                Convert All
              </button>
              <button
                onClick={downloadAllZip}
                disabled={!files.some(f => f.status === 'done')}
                className="px-4 py-2 bg-zinc-900 text-white text-sm font-medium rounded-lg hover:bg-zinc-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm flex items-center"
              >
                <FileArchive className="w-4 h-4 mr-2" />
                Download ZIP
              </button>
            </div>
          </div>
        )}

        {/* File List */}
        <div className="mt-6 space-y-4">
          <AnimatePresence>
            {files.map((file, index) => (
              <motion.div
                key={file.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white p-4 rounded-xl border border-zinc-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
              >
                <div className="flex items-start sm:items-center space-x-4 flex-1 min-w-0">
                  <div className="flex items-center space-x-2 shrink-0">
                    <div className="w-16 h-16 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200 relative group/preview">
                      <img src={file.previewUrl} alt="original preview" className="w-full h-full object-cover" />
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover/preview:opacity-100 transition-opacity">
                        <span className="text-[10px] text-white font-medium uppercase tracking-wider">Orig</span>
                      </div>
                    </div>
                    
                    {file.status === 'done' && file.webpPreviewUrl && (
                      <>
                        <ArrowRight className="w-4 h-4 text-zinc-300" />
                        <div className="w-16 h-16 rounded-lg overflow-hidden bg-zinc-100 border border-zinc-200 relative group/preview">
                          <img src={file.webpPreviewUrl} alt="webp preview" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover/preview:opacity-100 transition-opacity">
                            <span className="text-[10px] text-white font-medium uppercase tracking-wider">WebP</span>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 flex flex-col justify-center">
                    <div className="flex items-center space-x-2">
                      <input 
                        type="text" 
                        value={file.customName} 
                        onChange={(e) => updateCustomName(file.id, e.target.value)}
                        placeholder="Filename"
                        className="text-sm font-medium text-zinc-900 bg-transparent border-b border-transparent hover:border-zinc-300 focus:border-indigo-500 focus:outline-none transition-colors truncate w-full max-w-[200px]"
                      />
                      <span className="text-sm text-zinc-400 shrink-0">.webp</span>
                    </div>
                    
                    <div className="flex items-center text-xs text-zinc-500 mt-1.5 space-x-2">
                      <span>{formatSize(file.originalSize)}</span>
                      {file.newSize && (
                        <>
                          <span>→</span>
                          <span className="text-emerald-600 font-medium">{formatSize(file.newSize)}</span>
                          <span className="text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded">
                            -{Math.round((1 - file.newSize / file.originalSize) * 100)}%
                          </span>
                        </>
                      )}
                    </div>
                    
                    {file.status === 'error' && (
                      <div className="flex items-center text-xs text-red-600 mt-1.5">
                        <AlertCircle className="w-3.5 h-3.5 mr-1" />
                        {file.errorMessage}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center space-x-3 shrink-0 sm:ml-4">
                  {file.status === 'idle' && (
                    <button
                      onClick={() => convertSingle(file.id)}
                      className="text-sm font-medium text-indigo-600 hover:text-indigo-700 px-3 py-1.5 rounded-md hover:bg-indigo-50 transition-colors"
                    >
                      Convert
                    </button>
                  )}
                  {file.status === 'converting' && (
                    <Loader2 className="w-5 h-5 text-indigo-600 animate-spin" />
                  )}
                  {file.status === 'done' && (
                    <>
                      <CheckCircle className="w-5 h-5 text-emerald-500" />
                      <button
                        onClick={() => downloadSingle(file)}
                        className="p-2 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors"
                        title="Download WebP"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={() => removeFile(file.id)}
                    className="p-2 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100 focus:opacity-100"
                    title="Remove"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </main>

      {/* Settings Modal */}
      <AnimatePresence>
        {isSettingsOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsSettingsOpen(false)}
              className="fixed inset-0 bg-black/20 backdrop-blur-sm z-40"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md bg-white rounded-2xl shadow-xl z-50 overflow-hidden max-h-[90vh] flex flex-col"
            >
              <div className="p-6 border-b border-zinc-100 shrink-0">
                <h2 className="text-lg font-semibold text-zinc-900">Global Settings</h2>
                <p className="text-sm text-zinc-500 mt-1">Configure conversion and naming rules.</p>
              </div>
              
              <div className="p-6 overflow-y-auto">
                <div className="space-y-6">
                  {/* Compression Settings */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wider">Compression</h3>
                    
                    <label className="flex items-center space-x-3 cursor-pointer">
                      <input 
                        type="checkbox" 
                        checked={settings.lossless}
                        onChange={(e) => setSettings({ ...settings, lossless: e.target.checked })}
                        className="w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500"
                      />
                      <div>
                        <span className="text-sm font-medium text-zinc-900 block">Lossless (Highest Quality)</span>
                        <span className="text-xs text-zinc-500">Produces larger files but preserves exact pixel data.</span>
                      </div>
                    </label>

                    {!settings.lossless && (
                      <div className="pt-2">
                        <div className="flex justify-between mb-2">
                          <label className="text-sm font-medium text-zinc-700">WebP Quality</label>
                          <span className="text-sm text-zinc-500">{Math.round(settings.quality * 100)}%</span>
                        </div>
                        <input
                          type="range"
                          min="0.1"
                          max="1"
                          step="0.05"
                          value={settings.quality}
                          onChange={(e) => setSettings({ ...settings, quality: parseFloat(e.target.value) })}
                          className="w-full h-2 bg-zinc-200 rounded-lg appearance-none cursor-pointer accent-indigo-600"
                        />
                        <p className="text-xs text-zinc-500 mt-2">
                          Lower quality means smaller file size but more visual artifacts. 80% is recommended.
                        </p>
                      </div>
                    )}
                  </div>

                  <hr className="border-zinc-100" />

                  {/* Naming Conventions */}
                  <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-zinc-900 uppercase tracking-wider">Bulk Naming</h3>
                    
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">Prefix</label>
                        <input 
                          type="text" 
                          value={settings.prefix}
                          onChange={(e) => setSettings({ ...settings, prefix: e.target.value })}
                          placeholder="e.g. opt_"
                          className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-zinc-700 mb-1">Suffix</label>
                        <input 
                          type="text" 
                          value={settings.suffix}
                          onChange={(e) => setSettings({ ...settings, suffix: e.target.value })}
                          placeholder="e.g. _web"
                          className="w-full px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <label className="flex items-center space-x-3 cursor-pointer mb-3">
                        <input 
                          type="checkbox" 
                          checked={settings.useSequence}
                          onChange={(e) => setSettings({ ...settings, useSequence: e.target.checked })}
                          className="w-4 h-4 text-indigo-600 rounded border-zinc-300 focus:ring-indigo-500"
                        />
                        <span className="text-sm font-medium text-zinc-900">Add Sequence Numbers</span>
                      </label>
                      
                      {settings.useSequence && (
                        <div className="pl-7">
                          <label className="block text-xs font-medium text-zinc-700 mb-1">Start Number</label>
                          <input 
                            type="number" 
                            min="0"
                            value={settings.sequenceStart}
                            onChange={(e) => setSettings({ ...settings, sequenceStart: parseInt(e.target.value) || 0 })}
                            className="w-full max-w-[120px] px-3 py-2 border border-zinc-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="p-4 bg-zinc-50 border-t border-zinc-100 flex justify-end shrink-0">
                <button
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-4 py-2 bg-zinc-900 text-white text-sm font-medium rounded-lg hover:bg-zinc-800 transition-colors"
                >
                  Done
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
