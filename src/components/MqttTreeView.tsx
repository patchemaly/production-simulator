import { useState } from 'react';
import { ChevronRight, ChevronDown, FileText } from 'lucide-react';
import * as React from 'react';

interface MqttMessage {
  topic: string;
  payload: string;
  timestamp: Date;
}

interface TreeNode {
  name: string;
  fullPath: string;
  children: Map<string, TreeNode>;
  messages: MqttMessage[];
  isExpanded: boolean;
}

interface MqttTreeViewProps {
  messages: MqttMessage[];
}

export function MqttTreeView({ messages }: MqttTreeViewProps) {
  const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());
  const [selectedTopic, setSelectedTopic] = useState<string | null>(null);

  // Build tree structure from messages - with stable ordering
  const buildTree = (): TreeNode => {
    const root: TreeNode = {
      name: 'root',
      fullPath: '',
      children: new Map(),
      messages: [],
      isExpanded: true
    };

    // Group messages by topic first to maintain order
    const messagesByTopic = new Map<string, MqttMessage[]>();
    messages.forEach(msg => {
      if (!messagesByTopic.has(msg.topic)) {
        messagesByTopic.set(msg.topic, []);
      }
      messagesByTopic.get(msg.topic)!.push(msg);
    });

    // Process topics in alphabetical order for stability
    const sortedTopics = Array.from(messagesByTopic.keys()).sort();
    
    sortedTopics.forEach(topic => {
      const topicMessages = messagesByTopic.get(topic)!;
      const parts = topic.split('/');
      let currentNode = root;
      let path = '';

      parts.forEach((part, index) => {
        path = path ? `${path}/${part}` : part;
        
        if (!currentNode.children.has(part)) {
          currentNode.children.set(part, {
            name: part,
            fullPath: path,
            children: new Map(),
            messages: [],
            isExpanded: false
          });
        }

        currentNode = currentNode.children.get(part)!;

        // If this is the last part, add all messages for this topic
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

  const selectTopic = (path: string) => {
    setSelectedTopic(path);
  };

  const renderNode = (node: TreeNode, depth: number = 0): React.ReactElement[] => {
    const elements: React.ReactElement[] = [];
    
    // Sort children alphabetically for stable display
    const sortedChildren = Array.from(node.children.entries()).sort((a, b) => 
      a[0].localeCompare(b[0])
    );
    
    sortedChildren.forEach(([_, childNode]) => {
      const isExpanded = expandedNodes.has(childNode.fullPath);
      const isSelected = selectedTopic === childNode.fullPath;
      const hasChildren = childNode.children.size > 0;
      const messageCount = childNode.messages.length;

      elements.push(
        <div key={childNode.fullPath}>
          <div
            className={`tree-node ${isSelected ? 'selected' : ''}`}
            style={{ paddingLeft: `${depth * 20 + 8}px` }}
            onClick={() => {
              if (hasChildren) {
                toggleNode(childNode.fullPath);
              }
              selectTopic(childNode.fullPath);
            }}
          >
            <span className="tree-icon">
              {hasChildren ? (
                isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />
              ) : (
                <FileText size={16} />
              )}
            </span>
            <span className="tree-label">{childNode.name}</span>
            {messageCount > 0 && (
              <span className="message-count">{messageCount}</span>
            )}
          </div>

          {isExpanded && hasChildren && renderNode(childNode, depth + 1)}
        </div>
      );
    });

    return elements;
  };

  const getSelectedMessages = (): MqttMessage[] => {
    if (!selectedTopic) return [];

    const findNode = (node: TreeNode, path: string): TreeNode | null => {
      if (node.fullPath === path) return node;
      
      for (const child of node.children.values()) {
        const found = findNode(child, path);
        if (found) return found;
      }
      
      return null;
    };

    const tree = buildTree();
    const node = findNode(tree, selectedTopic);
    return node?.messages || [];
  };

  const tree = buildTree();
  const selectedMessages = getSelectedMessages();
  const latestMessage = selectedMessages.length > 0 ? selectedMessages[0] : null;

  return (
    <div className="mqtt-tree-container">
      <div className="tree-panel">
        <div className="tree-header">
          <h3>Topics</h3>
          <span className="topic-count">{messages.length} messages</span>
        </div>
        <div className="tree-content">
          {tree.children.size === 0 ? (
            <div className="no-topics">No topics yet...</div>
          ) : (
            renderNode(tree, 0)
          )}
        </div>
      </div>

      <div className="message-panel">
        <div className="message-header">
          <h3>Message Details</h3>
          {selectedTopic && (
            <span className="selected-topic">{selectedTopic}</span>
          )}
        </div>
        <div className="message-content">
          {!selectedTopic ? (
            <div className="no-selection">Select a topic to view message details</div>
          ) : latestMessage ? (
            <>
              <div className="message-meta">
                <div className="meta-item">
                  <span className="meta-label">Topic:</span>
                  <span className="meta-value">{latestMessage.topic}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Timestamp:</span>
                  <span className="meta-value">{latestMessage.timestamp.toLocaleString()}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Messages:</span>
                  <span className="meta-value">{selectedMessages.length}</span>
                </div>
              </div>
              
              <div className="payload-section">
                <h4>Latest Payload:</h4>
                <div className="payload-viewer">
                  <pre>{formatPayload(latestMessage.payload)}</pre>
                </div>
              </div>

              {selectedMessages.length > 1 && (
                <div className="history-section">
                  <h4>Message History:</h4>
                  <div className="history-list">
                    {selectedMessages.slice(0, 10).map((msg, idx) => (
                      <div key={idx} className="history-item">
                        <span className="history-time">
                          {msg.timestamp.toLocaleTimeString()}
                        </span>
                        <span className="history-payload">
                          {msg.payload.substring(0, 50)}
                          {msg.payload.length > 50 && '...'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="no-messages">No messages for this topic</div>
          )}
        </div>
      </div>
    </div>
  );
}

function formatPayload(payload: string): string {
  try {
    const parsed = JSON.parse(payload);
    return JSON.stringify(parsed, null, 2);
  } catch {
    return payload;
  }
}
