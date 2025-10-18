import { useState, useEffect, useRef, useCallback, memo, useMemo } from 'react';
import { 
  ChevronDown, 
  ChevronUp,
  ChevronRight,
  Plus, 
  Settings, 
  Gauge, 
  Activity,
  AlertTriangle,
  PlayCircle,
  PauseCircle,
  Sliders,
  X,
  Database,
  Wifi,
  Server,
  Save,
  BarChart3,
  Network,
  Sun,
  Moon,
  Monitor,
  Trash2
} from 'lucide-react';
import './styles/App.css';
import './styles/metrics.css';
import { mqttInterop } from './interops/mqttInterop';
import type { MqttStatus } from './interops/mqttInterop';
import { UNSClient } from './components/UNSClient';
import { PersistentUNSTree } from './components/PersistentUNSTree';
import { MetricsDisplay } from './components/MetricsDisplay';

interface ProductionLineData {
  id: number;
  name: string;
  isExpanded: boolean;
  outfeed: number;
  runSignal: boolean;
  alarmID: number;
  defects: number;
  speed: number;
  defectInterval: number;
  publishToBroker?: boolean;
  enterprise?: string;
  site?: string;
  area?: string;
  line?: string;
  cell?: string;
}

interface ProductionLineProps {
  lineData: ProductionLineData;
  onUpdate: (id: number, updates: any) => void;
  onToggle: (id: number) => void;
  onDelete: (id: number) => void;
}

const ProductionLine = memo(function ProductionLine({ lineData, onUpdate, onToggle, onDelete }: ProductionLineProps) {
  const { id, name, isExpanded, outfeed, runSignal, alarmID, defects, speed, publishToBroker } = lineData;
  const [showSettings, setShowSettings] = useState(false);
  
  // Local state for pending ISA-95 configuration changes
  const [pendingConfig, setPendingConfig] = useState({
    enterprise: lineData.enterprise || '',
    site: lineData.site || '',
    area: lineData.area || '',
    line: lineData.line || '',
    cell: lineData.cell || ''
  });
  
  // Sync pending config when lineData changes (e.g., from import or reset)
  useEffect(() => {
    setPendingConfig({
      enterprise: lineData.enterprise || '',
      site: lineData.site || '',
      area: lineData.area || '',
      line: lineData.line || '',
      cell: lineData.cell || ''
    });
  }, [lineData.enterprise, lineData.site, lineData.area, lineData.line, lineData.cell]);
  
  // Check if there are unsaved changes
  const hasUnsavedChanges = 
    pendingConfig.enterprise !== (lineData.enterprise || '') ||
    pendingConfig.site !== (lineData.site || '') ||
    pendingConfig.area !== (lineData.area || '') ||
    pendingConfig.line !== (lineData.line || '') ||
    pendingConfig.cell !== (lineData.cell || '');
  
  // Save ISA-95 configuration
  const saveIsa95Config = () => {
    onUpdate(id, {
      enterprise: pendingConfig.enterprise,
      site: pendingConfig.site,
      area: pendingConfig.area,
      line: pendingConfig.line,
      cell: pendingConfig.cell
    });
  };

  // Build ISA-95 display name - memoized
  const displayName = useMemo(() => {
    const parts = [
      lineData.enterprise,
      lineData.site,
      lineData.area,
      lineData.line,
      lineData.cell
    ].filter(part => part?.trim());
    
    if (parts.length === 0) return name;
    return parts.join(' / ');
  }, [lineData.enterprise, lineData.site, lineData.area, lineData.line, lineData.cell, name]);

  // Validate ISA-95 configuration for publishing - memoized
  const missingFields = useMemo(() => {
    const missing = [];
    if (!lineData.enterprise?.trim()) missing.push('Enterprise');
    if (!lineData.site?.trim()) missing.push('Site');
    if (!lineData.area?.trim()) missing.push('Area');
    if (!lineData.line?.trim()) missing.push('Line');
    if (!lineData.cell?.trim()) missing.push('Cell');
    return missing;
  }, [lineData.enterprise, lineData.site, lineData.area, lineData.line, lineData.cell]);

  const canPublish = missingFields.length === 0;

  // Auto-disable publishing if ISA-95 config becomes invalid
  useEffect(() => {
    if (!canPublish && publishToBroker) {
      onUpdate(id, { publishToBroker: false });
    }
  }, [canPublish, publishToBroker, id, onUpdate]);

  // Note: Simulation interval moved to App component for better performance

  const toggleRunSignal = () => {
    const newRunSignal = !runSignal;
    const updates: any = { runSignal: newRunSignal };
    if (!newRunSignal) {
      updates.alarmID = Math.floor(Math.random() * 999) + 1;
    }
    onUpdate(id, updates);
    
    // Publish to MQTT if enabled
    if (publishToBroker && canPublish) {
      const baseTopic = `${lineData.enterprise}/${lineData.site}/${lineData.area}/${lineData.line}/${lineData.cell}/Common`;
      mqttInterop.publish(`${baseTopic}/RunSignal`, JSON.stringify(newRunSignal));
      if (!newRunSignal) {
        mqttInterop.publish(`${baseTopic}/AlarmID`, JSON.stringify(updates.alarmID));
      }
    }
  };

  interface SpeedChangeEvent extends React.ChangeEvent<HTMLInputElement> {}
  const handleSpeedChange = (e: SpeedChangeEvent): void => {
    const value: number = parseInt(e.target.value) || 0;
    if (value >= 0 && value <= 2000) {
      onUpdate(id, { speed: value });
      
      // Publish to MQTT if enabled
      if (publishToBroker && canPublish) {
        const baseTopic = `${lineData.enterprise}/${lineData.site}/${lineData.area}/${lineData.line}/${lineData.cell}/Common`;
        mqttInterop.publish(`${baseTopic}/Speed`, JSON.stringify(value));
      }
    }
  };

  if (!isExpanded) {
    return (
      <div className="production-line"
           onClick={() => onToggle(id)}
           style={{ cursor: 'pointer' }}>
        {publishToBroker && canPublish && (
          <span className="publish-indicator" title="Publishing to MQTT"></span>
        )}
        <div className="line-header" style={{ marginBottom: '0.75rem', borderBottom: 'none' }}>
          <h2 className="line-name">
            <Activity className="w-5 h-5" />
            {displayName}
          </h2>
          <ChevronDown className="w-6 h-6" style={{ color: 'var(--text-secondary)' }} />
        </div>
        <div className="metrics-grid">
          <div className="metric-card">
            <h4 className="metric-label">
              {runSignal ? <PlayCircle className="w-3 h-3" /> : <PauseCircle className="w-3 h-3" />}
              Run Signal
            </h4>
            <p className={`metric-value ${runSignal ? 'value-green' : 'value-red'}`}>
              {runSignal ? 'TRUE' : 'FALSE'}
            </p>
          </div>
          <div className="metric-card">
            <h4 className="metric-label">
              <Gauge className="w-3 h-3" />
              Outfeed
            </h4>
            <p className="metric-value value-blue">{outfeed}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="production-line">
      {/* Header with name, settings button, delete button, and collapse button */}
      <div className="line-header-compact">
        <div className="line-header-left">
          <h2 className="line-name">
            <Activity className="w-5 h-5" />
            {displayName}
          </h2>
        </div>
        <div className="line-header-right">
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="icon-button"
            title="Line Settings"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onDelete(id)} 
            className="icon-button"
            title="Delete Line"
            style={{ color: 'var(--danger)' }}
          >
            <Trash2 className="w-4 h-4" />
          </button>
          <button 
            onClick={() => onToggle(id)} 
            className="icon-button"
            title="Collapse"
          >
            <ChevronUp className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Publish to Broker Checkbox - Top of card */}
      <div className="publish-broker-section">
        <label className="input-label checkbox-label">
          <input
            type="checkbox"
            checked={!!publishToBroker}
            disabled={!canPublish}
            onChange={(e) => {
              if (canPublish) {
                onUpdate(id, { publishToBroker: e.target.checked });
              }
            }}
          />
          <span style={{ opacity: canPublish ? 1 : 0.5, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            Publish to broker
            {publishToBroker && canPublish && (
              <span className="publish-indicator" title="Publishing to MQTT"></span>
            )}
          </span>
        </label>
        {!canPublish && (
          <div className="publish-error">
            Missing ISA-95 fields: {missingFields.join(', ')}
          </div>
        )}
      </div>

      {/* Line Settings Panel */}
      {showSettings && (
        <div className="line-settings-panel">
          <div className="settings-panel-header" style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center' 
          }}>
            <h4>ISA-95 Configuration</h4>
            <button 
              className="icon-button" 
              onClick={() => setShowSettings(false)}
              style={{ padding: '0.25rem' }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="settings-panel-content">
            <div className="settings-field">
              <label>Enterprise</label>
              <input
                type="text"
                value={pendingConfig.enterprise}
                onChange={(e) => setPendingConfig({ ...pendingConfig, enterprise: e.target.value })}
                placeholder="e.g., Company"
              />
            </div>
            <div className="settings-field">
              <label>Site</label>
              <input
                type="text"
                value={pendingConfig.site}
                onChange={(e) => setPendingConfig({ ...pendingConfig, site: e.target.value })}
                placeholder="e.g., Factory1"
              />
            </div>
            <div className="settings-field">
              <label>Area</label>
              <input
                type="text"
                value={pendingConfig.area}
                onChange={(e) => setPendingConfig({ ...pendingConfig, area: e.target.value })}
                placeholder="e.g., Production"
              />
            </div>
            <div className="settings-field">
              <label>Line</label>
              <input
                type="text"
                value={pendingConfig.line}
                onChange={(e) => setPendingConfig({ ...pendingConfig, line: e.target.value })}
                placeholder="e.g., Line1"
              />
            </div>
            <div className="settings-field">
              <label>Cell</label>
              <input
                type="text"
                value={pendingConfig.cell}
                onChange={(e) => setPendingConfig({ ...pendingConfig, cell: e.target.value })}
                placeholder="e.g., Cell1"
              />
            </div>
            <div className="settings-field" style={{ marginTop: '1rem' }}>
              <button
                className={`button ${hasUnsavedChanges ? 'button-blue' : 'button-disabled'}`}
                onClick={saveIsa95Config}
                disabled={!hasUnsavedChanges}
                style={{ width: '100%' }}
              >
                <Save className="w-4 h-4" />
                Save Settings
              </button>
              {hasUnsavedChanges && (
                <p style={{ 
                  fontSize: '0.75rem', 
                  color: 'var(--text-warning)', 
                  marginTop: '0.5rem',
                  fontStyle: 'italic' 
                }}>
                  You have unsaved changes
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Control Panel */}
      <div className="control-panel">
        <h3 className="panel-title">
          <Sliders className="w-5 h-5" />
          Controls
        </h3>
        <div className="control-group">
          <div>
            <button
              onClick={toggleRunSignal}
              className={`button ${runSignal ? 'button-green' : 'button-red'}`}
            >
              {runSignal ? (
                <>
                  <PauseCircle className="w-5 h-5" />
                  STOP
                </>
              ) : (
                <>
                  <PlayCircle className="w-5 h-5" />
                  START
                </>
              )}
            </button>
          </div>
          <div className="input-group">
            <label className="input-label">
              <Gauge className="w-4 h-4 inline mr-2" />
              Speed (pieces/min, 0-2000):
            </label>
            <input
              type="number"
              min="0"
              max="2000"
              value={speed}
              onChange={handleSpeedChange}
              className="number-input"
            />
          </div>
        </div>
      </div>

      {/* Metrics Display - Compact */}
      <div className="metrics-panel-compact">
        <div className="metrics-header">
          <h3 className="panel-title">
            <Activity className="w-5 h-5" />
            Metrics
          </h3>
          <div className="text-right">
            <span className="alarm-id">
              <AlertTriangle className="w-4 h-4 inline mr-1" />
              Alarm ID:
            </span>
            <span className="alarm-value">{alarmID}</span>
          </div>
        </div>
        <div className="metrics-grid-compact">
          <div className="metric-card-compact">
            <h4 className="metric-label-compact">
              <Gauge className="w-3 h-3" />
              Outfeed
            </h4>
            <p className="metric-value-compact value-blue">{outfeed}</p>
          </div>
          <div className="metric-card-compact">
            <h4 className="metric-label-compact">
              <AlertTriangle className="w-3 h-3" />
              Defects
            </h4>
            <p className="metric-value-compact value-orange">{defects}</p>
          </div>
          <div className="metric-card-compact">
            <h4 className="metric-label-compact">
              {runSignal ? <PlayCircle className="w-3 h-3" /> : <PauseCircle className="w-3 h-3" />}
              Run Signal
            </h4>
            <p className={`metric-value-compact ${runSignal ? 'value-green' : 'value-red'}`}>
              {runSignal ? 'ON' : 'OFF'}
            </p>
          </div>
          <div className="metric-card-compact">
            <h4 className="metric-label-compact">
              <Sliders className="w-3 h-3" />
              Speed
            </h4>
            <p className="metric-value-compact value-purple">{speed}</p>
            <p className="metric-unit-compact">pcs/min</p>
          </div>
        </div>
      </div>
    </div>
  );
});

type ViewScreen = 'simulator' | 'uns-client' | 'analytics';

// State for UNS Client to persist across navigation
interface TopicMessages {
  [topic: string]: Array<{
    id: string;
    topic: string;
    payload: string;
    timestamp: Date;
  }>;
}

function ProductionSimulator() {
  const [lines, setLines] = useState<ProductionLineData[]>([
    {
      id: 1,
      name: 'Line 1',
      isExpanded: true,
      outfeed: 0,
      runSignal: false,
      alarmID: 0,
      defects: 0,
      speed: 100,
      defectInterval: 5,
      publishToBroker: false,
      enterprise: '',
      site: '',
      area: '',
      line: '',
      cell: ''
    }
  ]);
  const [nextId, setNextId] = useState(2);
  const [showSettings, setShowSettings] = useState(false);
  const [currentView, setCurrentView] = useState<ViewScreen>('simulator');
  
  // Theme state: 'light', 'dark', or 'system'
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('dark');
  
  // Group expansion state for ISA-95 hierarchy (Unconfigured is expanded by default)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set(['_unconfigured']));
  
  // Persistent UNS Client state
  const [unsTopicMessages, setUnsTopicMessages] = useState<TopicMessages>({});

  // Settings state
  const [connectionString, setConnectionString] = useState('');
  const [dbType, setDbType] = useState('mysql');
  const [opcuaEnabled, setOpcuaEnabled] = useState(false);
  const [opcuaEndpoint, setOpcuaEndpoint] = useState('');
  const [mqttEnabled, setMqttEnabled] = useState(true);
  const [mqttBroker, setMqttBroker] = useState('devarm64.local');
  const [mqttPort, setMqttPort] = useState('9001');
  const [restApiEnabled, setRestApiEnabled] = useState(false);
  const [restApiPort, setRestApiPort] = useState('3000');

  // ISA-95 Configuration
  const [isa95Enterprise, setIsa95Enterprise] = useState('');
  const [isa95Site, setIsa95Site] = useState('');
  const [isa95Area, setIsa95Area] = useState('');
  const [isa95Line, setIsa95Line] = useState('');

  // Selected topic for metrics display
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  // Resizable pane state (bottom section height in pixels)
  const [bottomPaneHeight, setBottomPaneHeight] = useState(400);
  const [isDragging, setIsDragging] = useState(false);
  const paneRef = useRef<HTMLDivElement>(null);

  // Horizontal resize state for UNS pane width
  const [unsPaneWidth, setUnsPaneWidth] = useState(280);
  const [isHorizontalDragging, setIsHorizontalDragging] = useState(false);

  // Interoperability connection status
  const [opcuaStatus, setOpcuaStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [mqttStatus, setMqttStatus] = useState<MqttStatus>('disconnected');
  const [restApiStatus, setRestApiStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');

  // OPC UA connect/disconnect effect
  useEffect(() => {
    if (opcuaEnabled) {
      setOpcuaStatus('connecting');
      // Simulate async connect
      const timeout = setTimeout(() => {
        if (opcuaEndpoint && opcuaEndpoint.startsWith('opc.tcp://')) {
          setOpcuaStatus('connected');
        } else {
          setOpcuaStatus('error');
        }
      }, 1000);
      return () => clearTimeout(timeout);
    } else {
      setOpcuaStatus('disconnected');
    }
  }, [opcuaEnabled, opcuaEndpoint]);

  // MQTT connect/disconnect effect
  useEffect(() => {
    if (mqttEnabled) {
      mqttInterop.connect({ broker: mqttBroker, port: mqttPort }, setMqttStatus);
      return () => mqttInterop.disconnect(setMqttStatus);
    } else {
      mqttInterop.disconnect(setMqttStatus);
    }
    // eslint-disable-next-line
  }, [mqttEnabled, mqttBroker, mqttPort]);

  // REST API connect/disconnect effect
  useEffect(() => {
    if (restApiEnabled) {
      setRestApiStatus('connecting');
      // Simulate async connect
      const timeout = setTimeout(() => {
        if (restApiPort && !isNaN(Number(restApiPort))) {
          setRestApiStatus('connected');
        } else {
          setRestApiStatus('error');
        }
      }, 1000);
      return () => clearTimeout(timeout);
    } else {
      setRestApiStatus('disconnected');
    }
  }, [restApiEnabled, restApiPort]);

  // Theme effect - apply theme to document
  useEffect(() => {
    const applyTheme = (isDark: boolean) => {
      document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    };

    if (theme === 'system') {
      // Detect system preference
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      applyTheme(mediaQuery.matches);
      
      // Listen for system theme changes
      const handler = (e: MediaQueryListEvent) => applyTheme(e.matches);
      mediaQuery.addEventListener('change', handler);
      return () => mediaQuery.removeEventListener('change', handler);
    } else {
      applyTheme(theme === 'dark');
    }
  }, [theme]);

  // Configuration persistence - Load from localStorage on mount
  useEffect(() => {
    const loadConfig = () => {
      try {
        const savedConfig = localStorage.getItem('production-simulator-config');
        if (savedConfig) {
          const config = JSON.parse(savedConfig);
          
          // Validate version (for future compatibility)
          if (config.version === 1) {
            // Load production lines (without runtime metrics)
            if (config.lines) {
              const loadedLines = config.lines.map((line: any) => ({
                ...line,
                outfeed: 0,  // Reset runtime metrics
                defects: 0,
                alarmID: 0,
                runSignal: false  // Start stopped
              }));
              setLines(loadedLines);
              setNextId(config.nextId || loadedLines.length + 1);
            }
            
            // Load MQTT settings
            if (config.mqtt) {
              setMqttEnabled(config.mqtt.enabled ?? true);
              setMqttBroker(config.mqtt.broker || 'devarm64.local');
              setMqttPort(config.mqtt.port || '9001');
            }
            
            // Load theme
            if (config.theme) {
              setTheme(config.theme);
            }
            
            // Load ISA-95 filter settings
            if (config.isa95Filter) {
              setIsa95Enterprise(config.isa95Filter.enterprise || '');
              setIsa95Site(config.isa95Filter.site || '');
              setIsa95Area(config.isa95Filter.area || '');
              setIsa95Line(config.isa95Filter.line || '');
            }
            
            // Load UI state
            if (config.ui) {
              setBottomPaneHeight(config.ui.bottomPaneHeight ?? 400);
              setUnsPaneWidth(config.ui.unsPaneWidth ?? 280);
              setCurrentView(config.ui.currentView || 'simulator');
              setSelectedTopic(config.ui.selectedTopic || null);
            }
          }
        }
      } catch (error) {
        console.error('Failed to load configuration:', error);
      }
    };
    
    loadConfig();
  }, []); // Run only once on mount

  // Configuration persistence - Save to localStorage (debounced)
  const saveTimeoutRef = useRef<number | null>(null);
  const lastSavedConfigRef = useRef<string>('');
  const isSavingRef = useRef(false);
  const pendingConfigRef = useRef<string>('');
  
  useEffect(() => {
    // Create a snapshot of ONLY configuration data (exclude runtime metrics)
    const configSnapshot = JSON.stringify(lines.map(l => ({
      id: l.id,
      name: l.name,
      isExpanded: l.isExpanded,
      speed: l.speed,
      defectInterval: l.defectInterval,
      publishToBroker: l.publishToBroker,
      enterprise: l.enterprise,
      site: l.site,
      area: l.area,
      line: l.line,
      cell: l.cell
    })));
    
    // Skip if configuration hasn't actually changed (ignore runtime metrics)
    if (configSnapshot === lastSavedConfigRef.current) {
      return;
    }
    
    // If there's already a pending save with the same config, don't schedule another
    if (saveTimeoutRef.current !== null && pendingConfigRef.current === configSnapshot) {
      return;
    }
    
    // Only clear if we have a different config to save
    if (saveTimeoutRef.current !== null) {
      clearTimeout(saveTimeoutRef.current);
    }
    
    // Store what we're about to save
    pendingConfigRef.current = configSnapshot;
    
    // Capture current state for the timeout callback
    const currentLines = lines;
    const currentNextId = nextId;
    const currentMqttEnabled = mqttEnabled;
    const currentMqttBroker = mqttBroker;
    const currentMqttPort = mqttPort;
    const currentTheme = theme;
    const currentIsa95Enterprise = isa95Enterprise;
    const currentIsa95Site = isa95Site;
    const currentIsa95Area = isa95Area;
    const currentIsa95Line = isa95Line;
    const currentBottomPaneHeight = bottomPaneHeight;
    const currentUnsPaneWidth = unsPaneWidth;
    const savedCurrentView = currentView;
    // Don't save selectedTopic - it's not critical and can contribute to size issues
    
    // Set a new timeout
    const timeoutId = window.setTimeout(() => {
      if (isSavingRef.current) {
        return;
      }
      
      isSavingRef.current = true;
      try {
        const config = {
          version: 1,
          lines: currentLines.map(line => ({
            id: line.id,
            name: line.name,
            isExpanded: line.isExpanded,
            speed: line.speed,
            defectInterval: line.defectInterval,
            publishToBroker: line.publishToBroker,
            enterprise: line.enterprise,
            site: line.site,
            area: line.area,
            line: line.line,
            cell: line.cell
          })),
          nextId: currentNextId,
          mqtt: {
            enabled: currentMqttEnabled,
            broker: currentMqttBroker,
            port: currentMqttPort
          },
          theme: currentTheme,
          isa95Filter: {
            enterprise: currentIsa95Enterprise,
            site: currentIsa95Site,
            area: currentIsa95Area,
            line: currentIsa95Line
          },
          ui: {
            bottomPaneHeight: currentBottomPaneHeight,
            unsPaneWidth: currentUnsPaneWidth,
            currentView: savedCurrentView
            // selectedTopic intentionally not saved
          }
        };
        
        const configString = JSON.stringify(config);
        
        try {
          localStorage.setItem('production-simulator-config', configString);
          lastSavedConfigRef.current = pendingConfigRef.current;
        } catch (storageError: any) {
          // If quota exceeded, try clearing and retry once
          if (storageError.name === 'QuotaExceededError' || storageError.message?.includes('quota')) {
            console.warn('⚠️ localStorage quota exceeded, clearing and retrying...');
            try {
              localStorage.clear();
              localStorage.setItem('production-simulator-config', configString);
              lastSavedConfigRef.current = pendingConfigRef.current;
              console.log('✅ Configuration saved after clearing localStorage');
            } catch (retryError) {
              console.error('❌ Auto-save failed:', retryError);
              alert('Unable to auto-save. Please use Export Config to save manually.');
            }
          } else {
            console.error('❌ Auto-save failed:', storageError);
          }
        }
        
        saveTimeoutRef.current = null;
        pendingConfigRef.current = '';
        isSavingRef.current = false;
      } catch (error) {
        console.error('❌ Failed to save configuration:', error);
        isSavingRef.current = false;
      }
    }, 1000);
    
    saveTimeoutRef.current = timeoutId;
  }, [lines, nextId, mqttEnabled, mqttBroker, mqttPort, theme, 
      isa95Enterprise, isa95Site, isa95Area, isa95Line, 
      bottomPaneHeight, unsPaneWidth, currentView]);

  // Handle vertical pane resize (between top and bottom sections)
  const handleMouseDown = () => {
    setIsDragging(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging || !paneRef.current) return;
      
      const paneRect = paneRef.current.getBoundingClientRect();
      const paneHeight = paneRect.height;
      const mouseY = e.clientY - paneRect.top;
      
      // Calculate new bottom height (mouse position from bottom)
      const newBottomHeight = paneHeight - mouseY;
      
      // Constrain between 200px and paneHeight - 200px
      const constrainedHeight = Math.max(200, Math.min(newBottomHeight, paneHeight - 200));
      setBottomPaneHeight(constrainedHeight);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  // Handle horizontal pane resize (UNS pane width)
  const handleHorizontalMouseDown = () => {
    setIsHorizontalDragging(true);
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isHorizontalDragging) return;
      
      // Calculate new width based on mouse position (accounting for sidebar)
      const newWidth = e.clientX - 80; // 80px is sidebar width
      
      // Constrain between 200px and 600px
      const constrainedWidth = Math.max(200, Math.min(newWidth, 600));
      setUnsPaneWidth(constrainedWidth);
    };

    const handleMouseUp = () => {
      setIsHorizontalDragging(false);
    };

    if (isHorizontalDragging) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
    }

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isHorizontalDragging]);

  const saveSettings = () => {
    // Save settings logic here
    console.log('Saving settings:', {
      database: { connectionString, dbType },
      interoperability: {
        opcua: { enabled: opcuaEnabled, endpoint: opcuaEndpoint },
        mqtt: { enabled: mqttEnabled, broker: mqttBroker, port: mqttPort },
        restApi: { enabled: restApiEnabled, port: restApiPort }
      }
    });
    setShowSettings(false);
  };
  
  const addLine = useCallback(() => {
    const newLine = {
      id: nextId,
      name: `Line ${nextId}`,
      isExpanded: true,
      outfeed: 0,
      runSignal: false,
      alarmID: 0,
      defects: 0,
      speed: 100,
      defectInterval: 5,
      publishToBroker: false,
      enterprise: '',
      site: '',
      area: '',
      line: '',
      cell: ''
    };
    setLines([...lines, newLine]);
    setNextId(nextId + 1);
  }, [lines, nextId]);
  
  // Add a cell with pre-filled ISA-95 hierarchy
  const addCell = useCallback((enterprise: string, site: string, area: string, line: string) => {
    setLines((prevLines) => {
      const currentNextId = prevLines.length > 0 
        ? Math.max(...prevLines.map(l => l.id)) + 1 
        : 1;
      
      // Find the highest cell number for this specific Line group
      const cellsInThisLine = prevLines.filter(l => 
        l.enterprise === enterprise && 
        l.site === site && 
        l.area === area && 
        l.line === line
      );
      
      // Extract cell numbers from existing cells (e.g., "Cell1" -> 1, "Cell2" -> 2)
      const cellNumbers = cellsInThisLine
        .map(l => {
          const match = l.cell?.match(/^Cell(\d+)$/i);
          return match ? parseInt(match[1], 10) : 0;
        })
        .filter(n => n > 0);
      
      const nextCellNumber = cellNumbers.length > 0 
        ? Math.max(...cellNumbers) + 1 
        : 1;
      
      const newLine: ProductionLineData = {
        id: currentNextId,
        name: `Cell ${currentNextId}`,
        isExpanded: true,
        outfeed: 0,
        runSignal: false,
        alarmID: 0,
        defects: 0,
        speed: 100,
        defectInterval: 5,
        publishToBroker: false,
        enterprise: enterprise || '',
        site: site || '',
        area: area || '',
        line: line || '',
        cell: `Cell${nextCellNumber}` // Auto-generate cell name
      };
      
      return [...prevLines, newLine];
    });
    
    setNextId((prev) => prev + 1);
  }, []);
  
  // Export configuration to JSON file
  const exportConfiguration = useCallback(() => {
    try {
      const config = {
        version: 1,
        exportDate: new Date().toISOString(),
        lines: lines.map(line => ({
          id: line.id,
          name: line.name,
          isExpanded: line.isExpanded,
          speed: line.speed,
          defectInterval: line.defectInterval,
          publishToBroker: line.publishToBroker,
          enterprise: line.enterprise,
          site: line.site,
          area: line.area,
          line: line.line,
          cell: line.cell
        })),
        nextId,
        mqtt: {
          enabled: mqttEnabled,
          broker: mqttBroker,
          port: mqttPort
        },
        theme,
        isa95Filter: {
          enterprise: isa95Enterprise,
          site: isa95Site,
          area: isa95Area,
          line: isa95Line
        },
        ui: {
          bottomPaneHeight,
          unsPaneWidth,
          currentView,
          selectedTopic
        }
      };
      
      const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `production-simulator-config-${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      
      console.log('Configuration exported successfully');
    } catch (error) {
      console.error('Failed to export configuration:', error);
      alert('Failed to export configuration. Check console for details.');
    }
  }, [lines, nextId, mqttEnabled, mqttBroker, mqttPort, theme, 
      isa95Enterprise, isa95Site, isa95Area, isa95Line, 
      bottomPaneHeight, unsPaneWidth, currentView, selectedTopic]);

  // Import configuration from JSON file
  const importConfiguration = useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json';
    
    input.onchange = (e: Event) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const config = JSON.parse(event.target?.result as string);
          
          if (config.version === 1) {
            // Import production lines (without runtime metrics)
            if (config.lines) {
              const importedLines = config.lines.map((line: any) => ({
                ...line,
                outfeed: 0,
                defects: 0,
                alarmID: 0,
                runSignal: false
              }));
              setLines(importedLines);
              setNextId(config.nextId || importedLines.length + 1);
            }
            
            // Import MQTT settings
            if (config.mqtt) {
              setMqttEnabled(config.mqtt.enabled ?? true);
              setMqttBroker(config.mqtt.broker || 'devarm64.local');
              setMqttPort(config.mqtt.port || '9001');
            }
            
            // Import theme
            if (config.theme) {
              setTheme(config.theme);
            }
            
            // Import ISA-95 filter settings
            if (config.isa95Filter) {
              setIsa95Enterprise(config.isa95Filter.enterprise || '');
              setIsa95Site(config.isa95Filter.site || '');
              setIsa95Area(config.isa95Filter.area || '');
              setIsa95Line(config.isa95Filter.line || '');
            }
            
            // Import UI state
            if (config.ui) {
              setBottomPaneHeight(config.ui.bottomPaneHeight ?? 400);
              setUnsPaneWidth(config.ui.unsPaneWidth ?? 280);
              setCurrentView(config.ui.currentView || 'simulator');
              setSelectedTopic(config.ui.selectedTopic || null);
            }
            
            console.log('Configuration imported successfully');
            alert('Configuration imported successfully!');
          } else {
            alert('Unsupported configuration version');
          }
        } catch (error) {
          console.error('Failed to import configuration:', error);
          alert('Failed to import configuration. Please check the file format.');
        }
      };
      
      reader.readAsText(file);
    };
    
    input.click();
  }, []);

  // Reset to default configuration
  const resetConfiguration = useCallback(() => {
    if (confirm('Are you sure you want to reset all settings to default? This cannot be undone.')) {
      // Reset lines
      setLines([{
        id: 1,
        name: 'Line 1',
        isExpanded: true,
        outfeed: 0,
        runSignal: false,
        alarmID: 0,
        defects: 0,
        speed: 100,
        defectInterval: 5,
        publishToBroker: false,
        enterprise: '',
        site: '',
        area: '',
        line: '',
        cell: ''
      }]);
      setNextId(2);
      
      // Reset MQTT settings
      setMqttEnabled(true);
      setMqttBroker('devarm64.local');
      setMqttPort('9001');
      
      // Reset theme
      setTheme('dark');
      
      // Reset ISA-95 filter
      setIsa95Enterprise('');
      setIsa95Site('');
      setIsa95Area('');
      setIsa95Line('');
      
      // Reset UI state
      setBottomPaneHeight(400);
      setUnsPaneWidth(280);
      setCurrentView('simulator');
      setSelectedTopic(null);
      
      // Clear localStorage
      localStorage.removeItem('production-simulator-config');
      
      console.log('Configuration reset to defaults');
      alert('Configuration has been reset to defaults');
    }
  }, []);
  
  interface UpdateLineFunction {
    (line: ProductionLineData): ProductionLineData;
  }
  interface UpdateLineObject {
    [key: string]: any;
  }
  type UpdateLineArg = UpdateLineFunction | UpdateLineObject;
  const updateLine = useCallback((id: number, updates: UpdateLineArg): void => {
    setLines((prevLines: ProductionLineData[]) =>
      prevLines.map((line: ProductionLineData) => {
        if (line.id === id) {
          if (typeof updates === 'function') {
            return (updates as UpdateLineFunction)(line);
          }
          return { ...line, ...(updates as UpdateLineObject) };
        }
        return line;
      })
    );
  }, []);
  
  // Global simulation interval - runs for all lines regardless of current view
  useEffect(() => {
    const lastDefectTimes = new Map<number, number>();
    
    const simulationInterval = setInterval(() => {
      setLines((prevLines) => 
        prevLines.map((line) => {
          if (!line.runSignal) return line;
          
          const incrementPerSecond = Math.floor(line.speed / 60);
          const newOutfeed = Math.floor(line.outfeed + incrementPerSecond);
          const now = Date.now();
          let newDefects = line.defects;
          let newDefectInterval = line.defectInterval;
          
          const lastDefectTime = lastDefectTimes.get(line.id) || now;
          if (now - lastDefectTime >= line.defectInterval * 1000) {
            newDefects = Math.floor(line.defects + 1);
            lastDefectTimes.set(line.id, now);
            newDefectInterval = Math.floor(Math.random() * 10) + 1;
          } else if (!lastDefectTimes.has(line.id)) {
            lastDefectTimes.set(line.id, now);
          }
          
          const updatedLine = {
            ...line,
            outfeed: newOutfeed,
            defects: newDefects,
            defectInterval: newDefectInterval
          };
          
          // Publish to MQTT if enabled and all ISA-95 fields are set
          if (updatedLine.publishToBroker) {
            const hasAllFields = 
              updatedLine.enterprise?.trim() &&
              updatedLine.site?.trim() &&
              updatedLine.area?.trim() &&
              updatedLine.line?.trim() &&
              updatedLine.cell?.trim();
              
            if (hasAllFields) {
              const baseTopic = `${updatedLine.enterprise}/${updatedLine.site}/${updatedLine.area}/${updatedLine.line}/${updatedLine.cell}/Common`;
              
              // Publish each metric
              mqttInterop.publish(`${baseTopic}/Outfeed`, JSON.stringify(updatedLine.outfeed));
              mqttInterop.publish(`${baseTopic}/Defects`, JSON.stringify(updatedLine.defects));
              mqttInterop.publish(`${baseTopic}/RunSignal`, JSON.stringify(updatedLine.runSignal));
              mqttInterop.publish(`${baseTopic}/Speed`, JSON.stringify(updatedLine.speed));
              mqttInterop.publish(`${baseTopic}/AlarmID`, JSON.stringify(updatedLine.alarmID));
            }
          }
          
          return updatedLine;
        })
      );
    }, 1000);
    
    return () => clearInterval(simulationInterval);
  }, []);
  
  interface ToggleLineFunction {
    (id: number): void;
  }
  const toggleLine: ToggleLineFunction = useCallback((id) => {
    setLines((prevLines: ProductionLineData[]) =>
      prevLines.map((line: ProductionLineData) =>
        line.id === id ? { ...line, isExpanded: !line.isExpanded } : line
      )
    );
  }, []);
  
  const deleteLine = useCallback((id: number) => {
    setLines((prevLines: ProductionLineData[]) =>
      prevLines.filter((line: ProductionLineData) => line.id !== id)
    );
  }, []);
  
  // Toggle group expansion
  const toggleGroup = useCallback((groupPath: string) => {
    setExpandedGroups(prev => {
      const newSet = new Set(prev);
      if (newSet.has(groupPath)) {
        newSet.delete(groupPath);
      } else {
        newSet.add(groupPath);
      }
      return newSet;
    });
  }, []);
  
  // Build ISA-95 hierarchical structure - memoized
  const hierarchy = useMemo(() => {
    interface HierarchyNode {
      name: string;
      path: string;
      level: 'enterprise' | 'site' | 'area' | 'line' | 'cell';
      children: Map<string, HierarchyNode>;
      lines: ProductionLineData[];
    }
    
    const root: Map<string, HierarchyNode> = new Map();
    
    lines.forEach(line => {
      // Skip lines without ISA-95 configuration
      const hasConfig = line.enterprise?.trim();
      if (!hasConfig) {
        // Store unconfigured lines under a special "Unconfigured" group
        const unconfiguredKey = '_unconfigured';
        if (!root.has(unconfiguredKey)) {
          root.set(unconfiguredKey, {
            name: 'Unconfigured',
            path: unconfiguredKey,
            level: 'enterprise',
            children: new Map(),
            lines: []
          });
        }
        root.get(unconfiguredKey)!.lines.push(line);
        return;
      }
      
      // Build path: Enterprise > Site > Area > Line > Cell
      let currentLevel = root;
      let currentPath = '';
      
      // Enterprise level
      const enterpriseKey = line.enterprise!;
      currentPath = enterpriseKey;
      if (!currentLevel.has(enterpriseKey)) {
        currentLevel.set(enterpriseKey, {
          name: enterpriseKey,
          path: currentPath,
          level: 'enterprise',
          children: new Map(),
          lines: []
        });
      }
      currentLevel = currentLevel.get(enterpriseKey)!.children;
      
      // Site level
      if (line.site?.trim()) {
        const siteKey = line.site;
        currentPath = `${currentPath}/${siteKey}`;
        if (!currentLevel.has(siteKey)) {
          currentLevel.set(siteKey, {
            name: siteKey,
            path: currentPath,
            level: 'site',
            children: new Map(),
            lines: []
          });
        }
        currentLevel = currentLevel.get(siteKey)!.children;
      }
      
      // Area level
      if (line.area?.trim()) {
        const areaKey = line.area;
        currentPath = `${currentPath}/${areaKey}`;
        if (!currentLevel.has(areaKey)) {
          currentLevel.set(areaKey, {
            name: areaKey,
            path: currentPath,
            level: 'area',
            children: new Map(),
            lines: []
          });
        }
        currentLevel = currentLevel.get(areaKey)!.children;
      }
      
      // Line level
      if (line.line?.trim()) {
        const lineKey = line.line;
        currentPath = `${currentPath}/${lineKey}`;
        if (!currentLevel.has(lineKey)) {
          currentLevel.set(lineKey, {
            name: lineKey,
            path: currentPath,
            level: 'line',
            children: new Map(),
            lines: []
          });
        }
        
        // Add all cards to the Line level, regardless of cell value
        // This keeps all cells within a line grouped together in one grid
        currentLevel.get(lineKey)!.lines.push(line);
      }
    });
    
    return root;
  }, [lines]); // Recalculate only when lines change
  
  // Render hierarchy as nested panes - wrapped in useCallback for stability
  const renderHierarchy = useCallback((nodes: Map<string, any>, depth: number = 0): React.ReactNode[] => {
    const elements: React.ReactNode[] = [];
    
    // Sort nodes alphabetically
    const sortedNodes = Array.from(nodes.entries()).sort((a, b) => a[0].localeCompare(b[0]));
    
    sortedNodes.forEach(([_key, node]) => {
      const isExpanded = expandedGroups.has(node.path);
      const hasChildren = node.children.size > 0;
      const hasLines = node.lines.length > 0;
      
      // Count total lines recursively
      const countLines = (n: any): number => {
        let count = n.lines.length;
        if (n.children.size > 0) {
          Array.from(n.children.values()).forEach((child: any) => {
            count += countLines(child);
          });
        }
        return count;
      };
      
      const totalCount = countLines(node);
      
      // Render as nested pane containers
      if (node.level !== 'cell') {
        elements.push(
          <div key={node.path} className="isa95-group-pane">
            {/* Group header */}
            <div className="isa95-pane-header">
              <div 
                className="pane-header-content"
                onClick={() => toggleGroup(node.path)}
              >
                {hasChildren || hasLines ? (
                  isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />
                ) : null}
                <span className="pane-level-label">{node.level}</span>
                <span className="pane-name">{node.name}</span>
                {totalCount > 0 && <span className="pane-count">{totalCount}</span>}
              </div>
            </div>
            
            {/* Nested content */}
            {isExpanded && (hasChildren || hasLines) && (
              <div className="isa95-pane-content">
                {/* Add Cell button - only show on Line level inside content */}
                {node.level === 'line' && (
                  <button
                    className="button button-blue"
                    onClick={() => {
                      // Extract hierarchy from the path
                      const pathParts = node.path.split('/');
                      const enterprise = pathParts[0] || '';
                      const site = pathParts[1] || '';
                      const area = pathParts[2] || '';
                      const line = pathParts[3] || '';
                      console.log('Add Cell button clicked!', { enterprise, site, area, line, path: node.path, pathParts });
                      addCell(enterprise, site, area, line);
                    }}
                    title="Add Cell to this Line"
                  >
                    <Plus className="w-5 h-5" />
                    Add Cell
                  </button>
                )}
                
                {/* Render cards if this level has them (e.g., unconfigured) */}
                {hasLines && (
                  <div className="isa95-cards-grid">
                    {[...node.lines].sort((a: ProductionLineData, b: ProductionLineData) => a.id - b.id).map((line: ProductionLineData) => (
                      <ProductionLine
                        key={line.id}
                        lineData={line}
                        onUpdate={updateLine}
                        onToggle={toggleLine}
                        onDelete={deleteLine}
                      />
                    ))}
                  </div>
                )}
                {/* Render nested children */}
                {hasChildren && renderHierarchy(node.children, depth + 1)}
              </div>
            )}
          </div>
        );
      } else {
        // Cell level - render cards in a grid
        if (hasLines) {
          elements.push(
            <div key={node.path} className="isa95-cards-grid">
              {[...node.lines].sort((a: ProductionLineData, b: ProductionLineData) => a.id - b.id).map((line: ProductionLineData) => (
                <ProductionLine
                  key={line.id}
                  lineData={line}
                  onUpdate={updateLine}
                  onToggle={toggleLine}
                  onDelete={deleteLine}
                />
              ))}
            </div>
          );
        }
      }
    });
    
    return elements;
  }, [expandedGroups, toggleLine, updateLine, deleteLine, addCell]); // Include all dependencies
  
  // Memoize the rendered hierarchy - only recalculate when hierarchy or expandedGroups change
  const renderedHierarchy = useMemo(() => {
    return renderHierarchy(hierarchy);
  }, [hierarchy, expandedGroups, renderHierarchy]);
  
  return (
    <div className="app-container">
      {/* Fixed Theme Banner - Top Right */}
      <div className="theme-banner">
        <div className="theme-toggle-group">
          <button
            onClick={() => setTheme('light')}
            className={`theme-toggle-btn ${theme === 'light' ? 'active' : ''}`}
            title="Light Mode"
          >
            <Sun />
          </button>
          <button
            onClick={() => setTheme('dark')}
            className={`theme-toggle-btn ${theme === 'dark' ? 'active' : ''}`}
            title="Dark Mode"
          >
            <Moon />
          </button>
          <button
            onClick={() => setTheme('system')}
            className={`theme-toggle-btn ${theme === 'system' ? 'active' : ''}`}
            title="System Theme"
          >
            <Monitor />
          </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <div className="sidebar">
        <div
          className={`sidebar-item ${currentView === 'simulator' ? 'active' : ''}`}
          onClick={() => setCurrentView('simulator')}
          title="Production Simulator"
        >
          <Activity />
        </div>
        <div
          className={`sidebar-item ${currentView === 'uns-client' ? 'active' : ''}`}
          onClick={() => setCurrentView('uns-client')}
          title="MQTT Broker"
        >
          <Network />
        </div>
        <div
          className={`sidebar-item ${currentView === 'analytics' ? 'active' : ''}`}
          onClick={() => setCurrentView('analytics')}
          title="Analytics"
        >
          <BarChart3 />
        </div>
        <div style={{ flex: 1 }} />
        <div
          className="sidebar-item"
          onClick={() => setShowSettings(true)}
          title="Settings"
        >
          <Settings />
        </div>
      </div>

      {/* Persistent Left Pane - UNS Tree Structure */}
      <div className="persistent-left-pane" ref={paneRef} style={{ width: `${unsPaneWidth}px` }}>
        <div 
          className="pane-section pane-section-top"
          style={{ height: `calc(100% - ${bottomPaneHeight}px)` }}
        >
          <PersistentUNSTree 
            topicMessages={unsTopicMessages}
            isa95Config={{
              enterprise: isa95Enterprise,
              site: isa95Site,
              area: isa95Area,
              line: isa95Line
            }}
            onIsa95ConfigChange={(config) => {
              setIsa95Enterprise(config.enterprise);
              setIsa95Site(config.site);
              setIsa95Area(config.area);
              setIsa95Line(config.line);
            }}
            selectedTopic={selectedTopic}
            onTopicSelect={setSelectedTopic}
          />
        </div>
        <div 
          className="pane-divider"
          onMouseDown={handleMouseDown}
        >
          <div className="divider-handle"></div>
        </div>
        <div 
          className="pane-section pane-section-bottom"
          style={{ height: `${bottomPaneHeight}px` }}
        >
          <MetricsDisplay 
            selectedTopic={selectedTopic}
            topicMessages={unsTopicMessages}
          />
        </div>
      </div>

      {/* Vertical divider for horizontal resize */}
      <div className="pane-vertical-divider" onMouseDown={handleHorizontalMouseDown} style={{ ['--uns-pane-width' as any]: `${unsPaneWidth}px` }} />

      {/* Main Content Area */}
      <div className="content-wrapper" style={{ marginLeft: `${80 + unsPaneWidth}px` }}>
        {/* Simulator View - keep mounted but hidden */}
        <div style={{ display: currentView === 'simulator' ? 'block' : 'none' }}>
          <div className="header">
            <h1 className="title">Production Line Simulator</h1>
            <button
              onClick={addLine}
              className="button button-blue"
            >
              <Plus className="w-5 h-5" />
              Add Line
            </button>
          </div>
          <div className="production-lines">
            {renderedHierarchy}
          </div>
        </div>

        {/* UNS Client View - keep mounted but hidden */}
        <div style={{ display: currentView === 'uns-client' ? 'block' : 'none' }}>
          <UNSClient
            mqttBroker={mqttBroker}
            mqttPort={mqttPort}
            mqttEnabled={mqttEnabled}
            topicMessages={unsTopicMessages}
            setTopicMessages={setUnsTopicMessages}
          />
        </div>

        {/* Analytics View - keep mounted but hidden */}
        <div style={{ display: currentView === 'analytics' ? 'block' : 'none' }}>
          <div className="header">
            <h1 className="title">Analytics Dashboard</h1>
            <p style={{ color: 'var(--text-secondary)', marginTop: '1rem' }}>
              Coming soon...
            </p>
          </div>
        </div>
      </div>

      {/* Settings Modal */}
      <div className={`modal-overlay ${showSettings ? 'show' : ''}`}>
        <div className="modal">
          <div className="modal-header">
            <h2 className="modal-title">
              <Settings className="w-6 h-6" />
              Settings
            </h2>
            <button className="modal-close" onClick={() => setShowSettings(false)}>
              <X className="w-6 h-6" />
            </button>
          </div>
          <div className="settings-form">
            <div className="settings-section">
              <h3 className="settings-section-title">
                <Database className="w-5 h-5" />
                Database Configuration
              </h3>
              <div className="form-group">
                <label className="form-label">Connection String</label>
                <input
                  type="text"
                  className="form-input"
                  value={connectionString}
                  onChange={(e) => setConnectionString(e.target.value)}
                  placeholder="e.g., mysql://user:password@localhost:3306/db"
                />
              </div>
              <div className="form-group">
                <label className="form-label">Database Type</label>
                <select
                  className="form-input"
                  value={dbType}
                  onChange={(e) => setDbType(e.target.value)}
                >
                  <option value="mysql">MySQL</option>
                  <option value="postgresql">PostgreSQL</option>
                  <option value="mongodb">MongoDB</option>
                  <option value="sqlite">SQLite</option>
                </select>
              </div>
            </div>

            <div className="settings-section">
              <h3 className="settings-section-title">
                <Wifi className="w-5 h-5" />
                OPC UA Configuration
              </h3>
              <div className="form-group">
                <div className="toggle-group">
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={opcuaEnabled}
                      onChange={(e) => setOpcuaEnabled(e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                  <span className="form-label">Enable OPC UA</span>
                  <span style={{marginLeft:8, fontSize:'0.85em'}}>
                    {opcuaStatus === 'connected' && '🟢 Connected'}
                    {opcuaStatus === 'connecting' && '🟡 Connecting...'}
                    {opcuaStatus === 'error' && '🔴 Error'}
                    {opcuaStatus === 'disconnected' && '⚪ Off'}
                  </span>
                </div>
              </div>
              {opcuaEnabled && (
                <div className="form-group">
                  <label className="form-label">OPC UA Endpoint</label>
                  <input
                    type="text"
                    className="form-input"
                    value={opcuaEndpoint}
                    onChange={(e) => setOpcuaEndpoint(e.target.value)}
                    placeholder="opc.tcp://localhost:4840"
                  />
                </div>
              )}
            </div>

            <div className="settings-section">
              <h3 className="settings-section-title">
                <Server className="w-5 h-5" />
                MQTT Configuration
              </h3>
              <div className="form-group">
                <div className="toggle-group">
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={mqttEnabled}
                      onChange={(e) => setMqttEnabled(e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                  <span className="form-label">Enable MQTT</span>
                  <span style={{marginLeft:8, fontSize:'0.85em'}}>
                    {mqttStatus === 'connected' && '🟢 Connected'}
                    {mqttStatus === 'connecting' && '🟡 Connecting...'}
                    {mqttStatus === 'error' && '🔴 Error'}
                    {mqttStatus === 'disconnected' && '⚪ Off'}
                  </span>
                </div>
              </div>
              {mqttEnabled && (
                <>
                  <div className="form-group">
                    <label className="form-label">MQTT Broker</label>
                    <input
                      type="text"
                      className="form-input"
                      value={mqttBroker}
                      onChange={(e) => setMqttBroker(e.target.value)}
                      placeholder="mqtt://localhost"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">MQTT Port</label>
                    <input
                      type="text"
                      className="form-input"
                      value={mqttPort}
                      onChange={(e) => setMqttPort(e.target.value)}
                      placeholder="1883"
                    />
                  </div>
                </>
              )}
            </div>

            <div className="settings-section">
              <h3 className="settings-section-title">
                <Server className="w-5 h-5" />
                REST API Configuration
              </h3>
              <div className="form-group">
                <div className="toggle-group">
                  <label className="toggle-switch">
                    <input
                      type="checkbox"
                      checked={restApiEnabled}
                      onChange={(e) => setRestApiEnabled(e.target.checked)}
                    />
                    <span className="toggle-slider"></span>
                  </label>
                  <span className="form-label">Enable REST API</span>
                  <span style={{marginLeft:8, fontSize:'0.85em'}}>
                    {restApiStatus === 'connected' && '🟢 Connected'}
                    {restApiStatus === 'connecting' && '🟡 Connecting...'}
                    {restApiStatus === 'error' && '🔴 Error'}
                    {restApiStatus === 'disconnected' && '⚪ Off'}
                  </span>
                </div>
              </div>
              {restApiEnabled && (
                <div className="form-group">
                  <label className="form-label">REST API Port</label>
                  <input
                    type="text"
                    className="form-input"
                    value={restApiPort}
                    onChange={(e) => setRestApiPort(e.target.value)}
                    placeholder="3000"
                  />
                </div>
              )}
            </div>
          </div>
          
          {/* Configuration Management Section */}
          <div className="settings-section">
            <h3 className="section-title">Configuration Management</h3>
            <div className="settings-grid">
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label className="form-label">Save & Restore Configuration</label>
                <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                  <button 
                    className="button button-blue"
                    onClick={exportConfiguration}
                    title="Download configuration as JSON file"
                  >
                    <Save className="w-4 h-4" />
                    Export Config
                  </button>
                  <button 
                    className="button button-green"
                    onClick={importConfiguration}
                    title="Load configuration from JSON file"
                  >
                    📂 Import Config
                  </button>
                  <button 
                    className="button button-gray"
                    onClick={resetConfiguration}
                    title="Reset all settings to default"
                  >
                    ⟲ Reset to Defaults
                  </button>
                </div>
                <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.5rem' }}>
                  Auto-saves to browser storage every second. Export to save a backup file.
                </p>
              </div>
            </div>
          </div>
          
          <div className="modal-footer">
            <button
              className="button button-gray"
              onClick={() => setShowSettings(false)}
            >
              Cancel
            </button>
            <button className="button button-blue" onClick={saveSettings}>
              <Save className="w-5 h-5" />
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default ProductionSimulator;
