import React, { useState } from 'react';
import { Download, Link as LinkIcon, Instagram, Facebook, Video, Loader2, AlertCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { saveAs } from 'file-saver';

type Platform = 'instagram' | 'facebook' | 'tiktok' | 'unknown';

export default function SocialDownloader() {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<{ items: { type: 'image' | 'video', url: string, thumb?: string }[], platform: Platform } | null>(null);

  const detectPlatform = (inputUrl: string): Platform => {
    if (inputUrl.includes('instagram.com')) return 'instagram';
    if (inputUrl.includes('facebook.com') || inputUrl.includes('fb.watch') || inputUrl.includes('fb.gg')) return 'facebook';
    if (inputUrl.includes('tiktok.com')) return 'tiktok';
    return 'unknown';
  };

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) {
      setError('Please enter a valid URL');
      return;
    }

    const platform = detectPlatform(url);
    if (platform === 'unknown') {
      setError('Unsupported URL. Please enter a valid Instagram, Facebook, or TikTok link.');
      return;
    }

    setError('');
    setLoading(true);
    setResults(null);

    try {
      const response = await fetch('/api/download', {
        method: 'POST',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ url: url })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Gagal mengambil media. Layanan mungkin sedang sibuk.');
      }

      if (data.error) {
        throw new Error(data.error);
      }

      if (data.status === 'error') {
        throw new Error(data.text || 'Gagal mengekstrak media dari URL ini.');
      }

      let items: { type: 'image' | 'video', url: string, thumb?: string }[] = [];

      if (data.status === 'picker' && data.picker && data.picker.length > 0) {
        items = data.picker.map((item: any) => ({
          type: item.type === 'photo' || item.type === 'image' ? 'image' : 'video',
          url: item.url,
          thumb: item.thumb || item.url
        }));
      } else if (data.url) {
        let mediaType: 'image' | 'video' = 'video';
        const lowerUrl = data.url.toLowerCase();
        
        if (lowerUrl.match(/\.(jpg|jpeg|png|webp)(\?.*)?$/i)) {
          mediaType = 'image';
        } else if (lowerUrl.match(/\.(mp4|webm|mov)(\?.*)?$/i)) {
          mediaType = 'video';
        } else if (platform === 'instagram') {
          if (lowerUrl.includes('scontent') && !lowerUrl.includes('video')) {
            mediaType = 'image';
          } else if (lowerUrl.includes('video') || lowerUrl.includes('mp4')) {
            mediaType = 'video';
          } else {
            // Default to image for instagram if we can't tell, as videos usually have 'video' in the URL
            mediaType = 'image';
          }
        }

        items = [{
          type: mediaType,
          url: data.url,
          thumb: data.url
        }];
      } else {
        throw new Error('Media tidak ditemukan.');
      }

      setResults({
        items,
        platform
      });
    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengambil media.');
    } finally {
      setLoading(false);
    }
  };

  const downloadSingleItem = async (item: { type: 'image' | 'video', url: string }, index: number, platform: Platform) => {
    if (item.type === 'image') {
      try {
        const proxyUrl = `/api/proxy-image?url=${encodeURIComponent(item.url)}`;
        const response = await fetch(proxyUrl);
        const blob = await response.blob();
        
        const img = new Image();
        const objectUrl = URL.createObjectURL(blob);
        
        img.onload = () => {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            canvas.toBlob((pngBlob) => {
              if (pngBlob) {
                saveAs(pngBlob, `${platform}_image_${Date.now()}_${index + 1}.png`);
              }
              URL.revokeObjectURL(objectUrl);
            }, 'image/png');
          }
        };
        img.onerror = () => {
          saveAs(blob, `${platform}_image_${Date.now()}_${index + 1}.png`);
          URL.revokeObjectURL(objectUrl);
        };
        img.src = objectUrl;
      } catch (err) {
        console.error('Download failed', err);
        saveAs(item.url, `${platform}_image_${Date.now()}_${index + 1}.png`);
      }
    } else {
      saveAs(item.url, `${platform}_video_${Date.now()}_${index + 1}.mp4`);
    }
  };

  const getPlatformIcon = (platform: Platform) => {
    switch (platform) {
      case 'instagram': return <Instagram className="w-5 h-5 text-pink-600" />;
      case 'facebook': return <Facebook className="w-5 h-5 text-blue-600" />;
      case 'tiktok': return <Video className="w-5 h-5 text-black" />;
      default: return <LinkIcon className="w-5 h-5 text-zinc-400" />;
    }
  };

  const getPlatformName = (platform: Platform) => {
    switch (platform) {
      case 'instagram': return 'Instagram';
      case 'facebook': return 'Facebook';
      case 'tiktok': return 'TikTok';
      default: return 'Social Media';
    }
  };

  return (
    <div className="pb-20">
      <header className="bg-white border-b border-zinc-200 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center">
          <div className="flex items-center space-x-3">
            <div className="bg-pink-600 p-2 rounded-lg">
              <Download className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight">Social Media Downloader</h1>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="text-center mb-10">
          <h2 className="text-3xl font-bold text-zinc-900 mb-4">Download Any Media</h2>
          <p className="text-zinc-500 max-w-xl mx-auto">
            Save photos, reels, and stories from your favorite social platforms. Just paste the link below and we'll handle the rest.
          </p>
          <div className="flex items-center justify-center gap-6 mt-6">
            <div className="flex items-center text-sm font-medium text-zinc-600 bg-white px-4 py-2 rounded-full shadow-sm border border-zinc-200">
              <Instagram className="w-4 h-4 mr-2 text-pink-600" /> Instagram
            </div>
            <div className="flex items-center text-sm font-medium text-zinc-600 bg-white px-4 py-2 rounded-full shadow-sm border border-zinc-200">
              <Facebook className="w-4 h-4 mr-2 text-blue-600" /> Facebook
            </div>
            <div className="flex items-center text-sm font-medium text-zinc-600 bg-white px-4 py-2 rounded-full shadow-sm border border-zinc-200">
              <Video className="w-4 h-4 mr-2 text-black" /> TikTok
            </div>
          </div>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-zinc-200">
          <form onSubmit={handleDownload} className="relative">
            <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
              <LinkIcon className="h-5 w-5 text-zinc-400" />
            </div>
            <input
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError('');
              }}
              className="block w-full pl-11 pr-32 py-4 bg-zinc-50 border border-zinc-200 rounded-xl text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-pink-500 focus:border-transparent transition-all"
              placeholder="Paste URL here (e.g., https://www.instagram.com/p/...)"
              required
            />
            <button
              type="submit"
              disabled={loading}
              className="absolute inset-y-2 right-2 px-6 bg-zinc-900 text-white font-medium rounded-lg hover:bg-zinc-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-zinc-900 disabled:opacity-70 disabled:cursor-not-allowed transition-all flex items-center"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                'Fetch'
              )}
            </button>
          </form>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="mt-4 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start text-red-600 text-sm"
              >
                <AlertCircle className="w-5 h-5 mr-2 shrink-0" />
                <p>{error}</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {results && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-8 bg-white rounded-2xl shadow-sm border border-zinc-200 overflow-hidden"
            >
              <div className="p-4 border-b border-zinc-100 flex items-center justify-between bg-zinc-50/50">
                <div className="flex items-center space-x-2">
                  {getPlatformIcon(results.platform)}
                  <span className="font-medium text-zinc-900">{getPlatformName(results.platform)} Media</span>
                </div>
                <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 bg-zinc-200/50 px-2 py-1 rounded-md">
                  {results.items.length} Item{results.items.length > 1 ? 's' : ''}
                </span>
              </div>
              
              <div className="p-6">
                <div className="p-4 bg-emerald-50 border border-emerald-100 rounded-xl text-sm text-emerald-700 mb-6">
                  <p className="font-medium mb-1">Media Ditemukan!</p>
                  <p>Media berhasil diekstrak. Silakan klik tombol di bawah untuk mengunduh.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  {results.items.map((item, index) => (
                    <div key={index} className="flex flex-col bg-zinc-50 rounded-xl overflow-hidden border border-zinc-200">
                      <div className="aspect-square bg-zinc-100 relative group">
                        <img 
                          src={item.thumb || item.url} 
                          alt={`Media preview ${index + 1}`} 
                          className="w-full h-full object-cover"
                          referrerPolicy="no-referrer"
                        />
                        {item.type === 'video' && (
                          <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                            <div className="w-12 h-12 bg-white/90 rounded-full flex items-center justify-center backdrop-blur-sm">
                              <div className="w-0 h-0 border-t-[8px] border-t-transparent border-l-[12px] border-l-zinc-900 border-b-[8px] border-b-transparent ml-1" />
                            </div>
                          </div>
                        )}
                        <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md text-white text-xs px-2 py-1 rounded-md font-medium">
                          {item.type === 'video' ? 'Video' : 'Image'}
                        </div>
                      </div>
                      
                      <div className="p-4 flex-1 flex flex-col justify-end">
                        <button 
                          onClick={() => downloadSingleItem(item, index, results.platform)}
                          className="w-full py-2.5 px-4 bg-zinc-900 text-white font-medium rounded-lg hover:bg-zinc-800 transition-colors flex items-center justify-center shadow-sm text-sm"
                        >
                          <Download className="w-4 h-4 mr-2" />
                          Download {item.type === 'video' ? 'MP4' : 'PNG'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-6 border-t border-zinc-100">
                  <button 
                    onClick={() => {
                      setResults(null);
                      setUrl('');
                    }}
                    className="w-full py-3 px-4 bg-white text-zinc-700 font-medium rounded-xl hover:bg-zinc-50 border border-zinc-200 transition-colors"
                  >
                    Download Another
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}
