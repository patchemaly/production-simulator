import { useState, useEffect } from 'react';
import { Network, Wifi, AlertCircle } from 'lucide-react';
import { mqttInterop } from '../interops/mqttInterop';
import type { MqttStatus } from '../interops/mqttInterop';
import { MqttTreeView } from './MqttTreeView';

interface MqttMessage {
  id: string;
  topic: string;
  payload: string;
  timestamp: Date;
}

interface TopicMessages {
  [topic: string]: MqttMessage[];
}

interface UNSClientProps {
  mqttBroker: string;
  mqttPort: string;
  mqttEnabled: boolean;
  topicMessages: TopicMessages;
  setTopicMessages: React.Dispatch<React.SetStateAction<TopicMessages>>;
}

export function UNSClient({ mqttBroker, mqttPort, mqttEnabled, topicMessages, setTopicMessages }: UNSClientProps) {
  const [status, setStatus] = useState<MqttStatus>('disconnected');
  const [subscriptionTopic, setSubscriptionTopic] = useState('#');

  // Convert topicMessages object to flat array for the tree view
  const allMessages = Object.values(topicMessages).flat();

  useEffect(() => {
    if (mqttEnabled && mqttBroker && mqttPort) {
      // Don't create a new connection, just subscribe when connected
      setStatus('connecting');
      
      // Wait a bit for the connection to be established
      const timer = setTimeout(() => {
        setStatus('connected');
        
        // Auto-subscribe to all topics
        mqttInterop.subscribe(subscriptionTopic, (topic, message) => {
          console.log('UNS Client received message:', topic, message);
          const newMessage: MqttMessage = {
            id: `${Date.now()}-${Math.random()}`,
            topic,
            payload: message,
            timestamp: new Date()
          };
          
          // Update messages by topic, keeping last 50 per topic
          setTopicMessages((prev) => {
            const topicMsgs = prev[topic] || [];
            return {
              ...prev,
              [topic]: [newMessage, ...topicMsgs].slice(0, 50)
            };
          });
        });
      }, 1000);

      return () => {
        clearTimeout(timer);
      };
    } else {
      setStatus('disconnected');
    }
  }, [mqttEnabled, mqttBroker, mqttPort, subscriptionTopic]);

  const handleSubscribe = () => {
    if (mqttInterop.isConnected()) {
      mqttInterop.subscribe(subscriptionTopic, (topic, message) => {
        const newMessage: MqttMessage = {
          id: `${Date.now()}-${Math.random()}`,
          topic,
          payload: message,
          timestamp: new Date()
        };
        // Update messages by topic
        setTopicMessages((prev) => {
          const topicMsgs = prev[topic] || [];
          return {
            ...prev,
            [topic]: [newMessage, ...topicMsgs].slice(0, 50)
          };
        });
      });
    }
  };

    const handlePublishTest = () => {
    if (status === 'connected') {
      const testTopic = 'test/topic';
      const testMessage = `Test message at ${new Date().toISOString()}`;
      mqttInterop.publish(testTopic, testMessage);
      
      // Also add to messages list
      const newMessage: MqttMessage = {
        id: `${Date.now()}-${Math.random()}`,
        topic: testTopic,
        payload: testMessage,
        timestamp: new Date()
      };
      // Update messages by topic
      setTopicMessages((prev) => {
        const topicMsgs = prev[testTopic] || [];
        return {
          ...prev,
          [testTopic]: [newMessage, ...topicMsgs].slice(0, 50)
        };
      });
    }
  };

  const handleClearMessages = () => {
    setTopicMessages({});
  };

  return (
    <div className="uns-client">
      <div className="uns-header">
        <div className="uns-title">
          <Network className="w-6 h-6" />
          <h2>MQTT Broker</h2>
        </div>
        <div className="uns-status">
          <Wifi className="w-5 h-5" />
          <span className={`status-badge status-${status}`}>
            {status === 'connected' && '🟢 Connected'}
            {status === 'connecting' && '🟡 Connecting...'}
            {status === 'error' && '🔴 Error'}
            {status === 'disconnected' && '⚪ Disconnected'}
          </span>
        </div>
      </div>

      {!mqttEnabled && (
        <div className="uns-warning">
          <AlertCircle className="w-5 h-5" />
          <p>MQTT is not enabled. Please enable it in Settings.</p>
        </div>
      )}

      {mqttEnabled && (
        <>
          <div className="uns-controls">
            <div className="subscription-control">
              <label className="form-label">Subscribe to Topic:</label>
              <div className="subscription-input-group">
                <input
                  type="text"
                  className="form-input"
                  value={subscriptionTopic}
                  onChange={(e) => setSubscriptionTopic(e.target.value)}
                  placeholder="# (all topics)"
                />
                <button
                  className="button button-blue"
                  onClick={handleSubscribe}
                  disabled={!mqttInterop.isConnected()}
                >
                  Subscribe
                </button>
              </div>
            </div>
            <button
              className="button button-green"
              onClick={handlePublishTest}
              disabled={!mqttInterop.isConnected()}
            >
              Publish Test
            </button>
            <button
              className="button button-gray"
              onClick={handleClearMessages}
            >
              Clear Messages
            </button>
          </div>

          <div className="uns-info">
            <p><strong>Broker:</strong> {mqttBroker || 'Not configured'}</p>
            <p><strong>Port:</strong> {mqttPort || 'Not configured'}</p>
            <p><strong>Messages Received:</strong> {allMessages.length}</p>
            <p><strong>Unique Topics:</strong> {Object.keys(topicMessages).length}</p>
          </div>

          <div className="uns-messages">
            <h3 className="messages-title">Live Messages - Tree View</h3>
            {allMessages.length === 0 ? (
              <div className="no-messages">
                <p>No messages received yet. Waiting for MQTT data...</p>
              </div>
            ) : (
              <MqttTreeView messages={allMessages} />
            )}
          </div>
        </>
      )}
    </div>
  );
}
