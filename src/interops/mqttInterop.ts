// MQTT interoperability logic for Production Simulator
import mqtt from 'mqtt';
import type { MqttClient } from 'mqtt';

export type MqttStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface MqttConfig {
  broker: string;
  port: string;
}

export interface MqttInterop {
  connect: (config: MqttConfig, onStatus: (status: MqttStatus) => void) => void;
  disconnect: (onStatus: (status: MqttStatus) => void) => void;
  publish: (topic: string, message: string) => void;
  subscribe: (topic: string, callback: (topic: string, message: string) => void) => void;
  isConnected: () => boolean;
  getClient: () => MqttClient | null;
  setLogging: (enabled: boolean) => void;
}

let mqttClient: MqttClient | null = null;
let subscriptionCallbacks: Map<string, (topic: string, message: string) => void> = new Map();
let globalMessageCallback: ((topic: string, message: string) => void) | null = null;
let loggingEnabled: boolean = false;

export const mqttInterop: MqttInterop = {
  connect: (config, onStatus) => {
    // Disconnect existing client if any
    if (mqttClient) {
      mqttClient.end();
      mqttClient = null;
    }

    // Validate config
    if (!config.broker || !config.port || isNaN(Number(config.port))) {
      onStatus('error');
      console.error('Invalid MQTT configuration');
      return;
    }

    onStatus('connecting');

    // Build connection URL
    // Support ws:// and wss:// for web browsers, mqtt:// for Node.js
    let brokerUrl = config.broker;
    if (!brokerUrl.startsWith('ws://') && !brokerUrl.startsWith('wss://') && !brokerUrl.startsWith('mqtt://')) {
      // Default to ws:// for browser compatibility
      brokerUrl = `ws://${config.broker}:${config.port}`;
    } else if (brokerUrl.startsWith('mqtt://')) {
      // For mqtt://, append port if not already in URL
      if (!brokerUrl.includes(':' + config.port)) {
        brokerUrl = `${brokerUrl}:${config.port}`;
      }
    }

    try {
      mqttClient = mqtt.connect(brokerUrl, {
        clientId: `production-simulator-${Math.random().toString(16).substr(2, 8)}`,
        clean: true,
        connectTimeout: 4000,
        reconnectPeriod: 1000,
      });

      mqttClient.on('connect', () => {
        onStatus('connected');
      });

      mqttClient.on('error', (err) => {
        console.error('MQTT connection error:', err);
        onStatus('error');
      });

      mqttClient.on('offline', () => {
        onStatus('disconnected');
      });

      mqttClient.on('reconnect', () => {
        onStatus('connecting');
      });

      mqttClient.on('message', (topic, payload) => {
        const message = payload.toString();
        
        // Log if logging is enabled
        if (loggingEnabled) {
          console.log('MQTT message received:', topic, message);
        }
        
        // Call global callback if exists (for wildcard subscriptions)
        if (globalMessageCallback) {
          globalMessageCallback(topic, message);
        }
        
        // Call specific topic callback if exists
        const callback = subscriptionCallbacks.get(topic);
        if (callback) {
          callback(topic, message);
        }
      });
    } catch (err) {
      console.error('Failed to create MQTT client:', err);
      onStatus('error');
    }
  },

  disconnect: (onStatus) => {
    if (mqttClient) {
      mqttClient.end();
      mqttClient = null;
      subscriptionCallbacks.clear();
      globalMessageCallback = null;
    }
    onStatus('disconnected');
  },

  publish: (topic, message) => {
    if (mqttClient && mqttClient.connected) {
      mqttClient.publish(topic, message, (err) => {
        if (err) {
          console.error('Failed to publish to MQTT:', err);
        }
      });
    } else {
      console.warn('MQTT client not connected, cannot publish');
    }
  },

  subscribe: (topic, callback) => {
    if (mqttClient && mqttClient.connected) {
      mqttClient.subscribe(topic, (err) => {
        if (err) {
          console.error('Failed to subscribe to MQTT topic:', err);
        } else {
          // If subscribing to wildcard (#), use global callback
          if (topic === '#' || topic.includes('+') || topic.includes('#')) {
            globalMessageCallback = callback;
          } else {
            subscriptionCallbacks.set(topic, callback);
          }
        }
      });
    } else {
      console.warn('MQTT client not connected, cannot subscribe');
    }
  },

  isConnected: () => {
    return mqttClient !== null && mqttClient.connected;
  },

  getClient: () => {
    return mqttClient;
  },

  setLogging: (enabled: boolean) => {
    loggingEnabled = enabled;
  },
};
