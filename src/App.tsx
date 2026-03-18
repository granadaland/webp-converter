import React, { useState } from 'react';
import { Image as ImageIcon, Download as DownloadIcon } from 'lucide-react';
import ImageConverter from './components/ImageConverter';
import SocialDownloader from './components/SocialDownloader';

export default function App() {
  const [activeTab, setActiveTab] = useState<'converter' | 'downloader'>('converter');

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 font-sans flex flex-col">
      {/* Global Navigation */}
      <nav className="bg-white border-b border-zinc-200 shrink-0">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 h-14 flex items-center space-x-8">
          <button
            onClick={() => setActiveTab('converter')}
            className={`flex items-center space-x-2 h-full border-b-2 transition-colors ${
              activeTab === 'converter' 
                ? 'border-indigo-600 text-indigo-600' 
                : 'border-transparent text-zinc-500 hover:text-zinc-900 hover:border-zinc-300'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span className="font-medium text-sm">Image Converter</span>
          </button>
          <button
            onClick={() => setActiveTab('downloader')}
            className={`flex items-center space-x-2 h-full border-b-2 transition-colors ${
              activeTab === 'downloader' 
                ? 'border-pink-600 text-pink-600' 
                : 'border-transparent text-zinc-500 hover:text-zinc-900 hover:border-zinc-300'
            }`}
          >
            <DownloadIcon className="w-4 h-4" />
            <span className="font-medium text-sm">Social Downloader</span>
          </button>
        </div>
      </nav>

      {/* Main Content Area */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'converter' ? <ImageConverter /> : <SocialDownloader />}
      </div>
    </div>
  );
}

