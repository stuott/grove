import { useEffect, useState } from "react";

export default function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    window.windowControls.isMaximized().then(setIsMaximized);
    window.windowControls.onMaximizedChange(setIsMaximized);
  }, []);

  return (
    <div
      className="flex items-center justify-end h-9 bg-chrome shrink-0 select-none"
      style={{ WebkitAppRegion: "drag" }}
    >
      <div
        className="flex items-stretch h-full"
        style={{ WebkitAppRegion: "no-drag" }}
      >
        <button
          onClick={() => window.windowControls.minimize()}
          className="w-11 flex items-center justify-center text-bark opacity-50 hover:opacity-100 hover:bg-white/10 transition-all duration-150 text-sm"
          title="Minimize"
        >
          ─
        </button>
        <button
          onClick={() => window.windowControls.maximize()}
          className="w-11 flex items-center justify-center text-bark opacity-50 hover:opacity-100 hover:bg-white/10 transition-all duration-150 text-sm"
          title={isMaximized ? "Restore" : "Maximize"}
        >
          {isMaximized ? "❐" : "□"}
        </button>
        <button
          onClick={() => window.windowControls.close()}
          className="w-11 flex items-center justify-center text-bark opacity-50 hover:opacity-100 hover:bg-amber/30 transition-all duration-150 text-base"
          title="Close"
        >
          ×
        </button>
      </div>
    </div>
  );
}
