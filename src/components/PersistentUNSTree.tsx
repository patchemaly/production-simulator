import { useState, useEffect } from 'react';
import { ChevronRight, ChevronDown, FileText, Settings } from 'lucide-react';
import * as React from 'react';

interface MqttMessage {
  id: string;
  topic: string;
  payload: string;
  timestamp: Date;
}

interface TopicMessages {
  [topic: string]: MqttMessage[];
}

interface TreeNode {
  name: string;
  fullPath: string;
  children: Map<string, TreeNode>;
  messages: MqttMessage[];
  isExpanded: boolean;
}

interface PersistentUNSTreeProps {
  topicMessages: TopicMessages;
  isa95Config: {
    enterprise: string;
    site: string;
    area: string;
    line: string;
  };
  onIsa95ConfigChange: (config: {
    enterprise: string;
    site: string;
    area: string;
    line: string;
  }) => void;
  selectedTopic: string | null;
  onTopicSelect: (topic: string | null) => void;
}

export function PersistentUNSTree({ topicMessages, isa95Config, onIsa95ConfigChange, selectedTopic, onTopicSelect }: PersistentUNSTreeProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [showSettings, setShowSettings] = useState(false);
  
  // Local state for settings form
  const [localConfig, setLocalConfig] = useState(isa95Config);

  // Sync localConfig when isa95Config changes (e.g., loaded from localStorage)
  useEffect(() => {
    setLocalConfig(isa95Config);
  }, [isa95Config]);

  // Filter topics based on ISA-95 structure
  const filterByIsa95 = (topic: string): boolean => {
    // Enterprise is required - show nothing if not configured
    if (!isa95Config.enterprise) {
      return false;
    }

    const parts = topic.split('/').filter(p => p.length > 0);
    
    // Check if topic matches ISA-95 hierarchy: enterprise/site/area/line/...
    let partIndex = 0;

    // Enterprise is required
    if (parts[partIndex] !== isa95Config.enterprise) return false;
    partIndex++;
    
    // If site is configured, it must match
    if (isa95Config.site) {
      if (parts[partIndex] !== isa95Config.site) return false;
      partIndex++;
    }
    
    // If area is configured, it must match
    if (isa95Config.area) {
      if (parts[partIndex] !== isa95Config.area) return false;
      partIndex++;
    }
    
    // If line is configured, it must match
    if (isa95Config.line) {
      if (parts[partIndex] !== isa95Config.line) return false;
      partIndex++;
    }

    return true;
  };

  const handleApplySettings = () => {
    onIsa95ConfigChange(localConfig);
    setShowSettings(false);
  };

  // Build tree structure from messages - with stable ordering
  const buildTree = (): TreeNode => {
    const root: TreeNode = {
      name: 'root',
      fullPath: '',
      children: new Map(),
      messages: [],
      isExpanded: true
    };

    const allMessages = Object.values(topicMessages).flat();

    // Group messages by topic first to maintain order
    const messagesByTopic = new Map<string, MqttMessage[]>();
    allMessages.forEach(msg => {
      if (!messagesByTopic.has(msg.topic)) {
        messagesByTopic.set(msg.topic, []);
      }
      messagesByTopic.get(msg.topic)!.push(msg);
    });

    // Process topics in alphabetical order for stability, filtered by ISA-95
    const sortedTopics = Array.from(messagesByTopic.keys())
      .filter(topic => filterByIsa95(topic))
      .sort();
    
    sortedTopics.forEach(topic => {
      const topicMessages = messagesByTopic.get(topic)!;
      const parts = topic.split('/').filter(p => p.length > 0);
      let currentNode = root;
      let currentPath = '';

      parts.forEach((part, index) => {
        currentPath = currentPath ? `${currentPath}/${part}` : part;
        
        if (!currentNode.children.has(part)) {
          currentNode.children.set(part, {
            name: part,
            fullPath: currentPath,
            children: new Map(),
            messages: [],
            isExpanded: expandedNodes.has(currentPath)
          });
        }
        
        currentNode = currentNode.children.get(part)!;
        
        // Add messages to leaf nodes
        if (index === parts.length - 1) {
          currentNode.messages = topicMessages;
        }
      });
    });

    return root;
  };

  const toggleNode = (path: string) => {
    setExpandedNodes(prev => {
      const newSet = new Set(prev);
      if (newSet.has(path)) {
        newSet.delete(path);
      } else {
        newSet.add(path);
      }
      return newSet;
    });
  };

  const renderNode = (node: TreeNode, level: number): React.JSX.Element[] => {
    const elements: React.JSX.Element[] = [];
    
    // Sort children alphabetically for stable rendering
    const sortedChildren = Array.from(node.children.entries()).sort((a, b) => 
      a[0].localeCompare(b[0])
    );

    sortedChildren.forEach(([, child]) => {
      const isExpanded = expandedNodes.has(child.fullPath);
      const hasChildren = child.children.size > 0;
      const hasMessages = child.messages.length > 0;

      const isSelected = selectedTopic === child.fullPath;
      
      elements.push(
        <div key={child.fullPath}>
          <div
            className={`persistent-tree-node ${isSelected ? 'selected' : ''}`}
            style={{ paddingLeft: `${level * 0.75}rem` }}
            onClick={(e) => {
              if (hasChildren) {
                toggleNode(child.fullPath);
              }
              if (hasMessages) {
                e.stopPropagation();
                onTopicSelect(child.fullPath);
              }
            }}
          >
            <div className="tree-node-icon">
              {hasChildren ? (
                isExpanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />
              ) : (
                <FileText size={14} />
              )}
            </div>
            <span className="tree-node-label">{child.name}</span>
            {hasMessages && (
              <span className="tree-node-count">{child.messages.length}</span>
            )}
          </div>
          {isExpanded && hasChildren && renderNode(child, level + 1)}
        </div>
      );
    });

    return elements;
  };

  const tree = buildTree();
  const messageCount = Object.values(topicMessages).flat().length;
  const filteredTopicCount = Array.from(Object.keys(topicMessages)).filter(filterByIsa95).length;

  return (
    <div className="persistent-uns-tree">
      <div className="persistent-tree-header">
        <div className="header-row">
          <h3>UNS Structure</h3>
          <button 
            className="tree-settings-icon-btn"
            onClick={() => setShowSettings(!showSettings)}
            title="ISA-95 Filter Settings"
          >
            <Settings size={16} />
          </button>
        </div>
        <div className="tree-stats">
          <span className="stat-badge">{filteredTopicCount} topics</span>
          <span className="stat-badge">{messageCount} msgs</span>
        </div>
      </div>

      {/* ISA-95 Settings Panel */}
      {showSettings && (
        <div className="isa95-settings-panel">
          <div className="settings-panel-header">
            <h4>ISA-95 Filter</h4>
          </div>
          <div className="settings-panel-content">
            <div className="settings-field">
              <label>Enterprise</label>
              <input
                type="text"
                value={localConfig.enterprise}
                onChange={(e) => setLocalConfig({...localConfig, enterprise: e.target.value})}
                placeholder="e.g., Company"
              />
            </div>
            <div className="settings-field">
              <label>Site</label>
              <input
                type="text"
                value={localConfig.site}
                onChange={(e) => setLocalConfig({...localConfig, site: e.target.value})}
                placeholder="e.g., Factory1"
              />
            </div>
            <div className="settings-field">
              <label>Area</label>
              <input
                type="text"
                value={localConfig.area}
                onChange={(e) => setLocalConfig({...localConfig, area: e.target.value})}
                placeholder="e.g., Production"
              />
            </div>
            <div className="settings-field">
              <label>Line</label>
              <input
                type="text"
                value={localConfig.line}
                onChange={(e) => setLocalConfig({...localConfig, line: e.target.value})}
                placeholder="e.g., Line1"
              />
            </div>
            <div className="settings-panel-actions">
              <button 
                className="btn-apply"
                onClick={handleApplySettings}
              >
                Apply Filter
              </button>
              <button 
                className="btn-clear"
                onClick={() => {
                  const emptyConfig = { enterprise: '', site: '', area: '', line: '' };
                  setLocalConfig(emptyConfig);
                  onIsa95ConfigChange(emptyConfig);
                }}
              >
                Clear
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="persistent-tree-content">
        {!isa95Config.enterprise ? (
          <div className="tree-empty">
            <p>Configure Enterprise</p>
            <p className="tree-hint">Set enterprise in settings to view topics</p>
          </div>
        ) : tree.children.size === 0 ? (
          <div className="tree-empty">
            <p>No matching topics</p>
            <p className="tree-hint">Waiting for MQTT messages...</p>
          </div>
        ) : (
          <div className="tree-nodes">
            {renderNode(tree, 0)}
          </div>
        )}
      </div>
    </div>
  );
}
