import {
  faMinus,
  faWindowMaximize,
  faWindowRestore,
  faXmark,
} from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { useEffect, useState } from "react";

export default function TitleBar() {
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    window.windowControls.isMaximized().then(setIsMaximized);
    window.windowControls.onMaximizedChange(setIsMaximized);
  }, []);

  return (
    <div
      className="flex items-center justify-end h-12 bg-chrome shrink-0 select-none"
      style={{ WebkitAppRegion: "drag" }}
    >
      <div
        className="flex items-stretch h-full"
        style={{ WebkitAppRegion: "no-drag" }}
      >
        <button
          onClick={() => window.windowControls.minimize()}
          className="p-3 text-bark opacity-50 hover:opacity-100 hover:bg-white/10 transition-all duration-150"
          title="Minimize"
        >
          <FontAwesomeIcon icon={faMinus} />
        </button>
        <button
          onClick={() => window.windowControls.maximize()}
          className="p-3 text-bark opacity-50 hover:opacity-100 hover:bg-white/10 transition-all duration-150"
          title={isMaximized ? "Restore" : "Maximize"}
        >
          <FontAwesomeIcon
            icon={isMaximized ? faWindowRestore : faWindowMaximize}
          />
        </button>
        <button
          onClick={() => window.windowControls.close()}
          className="p-3 text-bark opacity-50 hover:opacity-100 hover:bg-rose-700/60 transition-all duration-150"
          title="Close"
        >
          <FontAwesomeIcon icon={faXmark} />
        </button>
      </div>
    </div>
  );
}
