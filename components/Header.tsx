import React, { useEffect, useState } from 'react';
import { Menu, Volume2, VolumeX } from 'lucide-react';
import { isSoundEnabled, setSoundEnabled, SOUND_SETTING_EVENT } from '../utils/soundEffects';

interface HeaderProps {
  setSidebarOpen: (open: boolean) => void;
}

const Header: React.FC<HeaderProps> = ({ setSidebarOpen }) => {
  const [soundOn, setSoundOn] = useState<boolean>(() => isSoundEnabled());

  useEffect(() => {
    const sync = () => setSoundOn(isSoundEnabled());
    window.addEventListener(SOUND_SETTING_EVENT, sync);
    return () => window.removeEventListener(SOUND_SETTING_EVENT, sync);
  }, []);

  return (
    <header className="h-20 bg-white border-b border-sage-100 flex items-center justify-between px-4 lg:px-8 shadow-sm shrink-0 z-10">
      <div className="flex items-center gap-4">
        <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-sage-600">
          <Menu size={24} />
        </button>
        {/* Desktop Search */}

      </div>

      <div className="flex items-center gap-3 md:gap-5">
        <button
          type="button"
          onClick={() => setSoundEnabled(!soundOn)}
          data-no-click-sound="true"
          title={soundOn ? 'Mute UI Sounds' : 'Enable UI Sounds'}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
            soundOn
              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
              : 'bg-sage-50 text-sage-500 border-sage-200 hover:bg-sage-100'
          }`}
        >
          {soundOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
          <span className="hidden sm:inline">{soundOn ? 'Sounds On' : 'Muted'}</span>
        </button>

        <div className="flex items-center gap-3 pl-3 border-l border-sage-100">
          <div className="text-right hidden md:block">
            <div className="text-sm font-bold text-sage-800">JFARM</div>
            <div className="text-xs text-sage-400">Sugarcane Management System</div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;