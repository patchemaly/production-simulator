# Production Line Simulator

A real-time production line simulator with ISA-95 hierarchical grouping, MQTT integration, and comprehensive metrics tracking.

## Features

- 🏭 **ISA-95 Hierarchical Grouping** - Organize production lines by Enterprise → Site → Area → Line → Cell
- 📊 **Real-time Metrics** - Track outfeed, defects, speed, run signals, and alarm IDs
- 🌐 **MQTT Integration** - Publish metrics to MQTT broker with WebSocket support
- 🎨 **Dark/Light/System Themes** - Adaptive UI with smooth theme transitions
- 💾 **Configuration Persistence** - Auto-save with export/import functionality
- 🔄 **UNS Client** - Unified Namespace browser with ISA-95 filtering
- 📱 **Responsive Design** - Works on desktop, tablet, and mobile devices

## Tech Stack

- **Frontend**: React 18 + TypeScript + Vite
- **Styling**: CSS with CSS Variables for theming
- **Icons**: Lucide React
- **MQTT**: MQTT.js with WebSocket transport
- **State Management**: React Hooks (useState, useEffect, useMemo, useCallback)

## Docker Deployment

### Quick Start with Docker Compose

The easiest way to run the entire stack (app + MQTT broker):

```bash
# Build and start all services
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

**Services:**
- Production Simulator: http://localhost:3000
- MQTT Broker (WebSocket): ws://localhost:9001
- MQTT Broker (TCP): mqtt://localhost:1883

### Build Docker Image Only

```bash
# Build the production image
docker build -t production-simulator:latest .

# Run the container
docker run -d -p 3000:80 --name production-simulator production-simulator:latest

# View logs
docker logs -f production-simulator

# Stop and remove
docker stop production-simulator
docker rm production-simulator
```

### Environment Variables

You can customize the MQTT broker connection by modifying the app settings or by using environment variables (if implemented):

```bash
docker run -d \
  -p 3000:80 \
  -e MQTT_BROKER=your-broker-host \
  -e MQTT_PORT=9001 \
  production-simulator:latest
```

## Local Development

### Prerequisites

- Node.js 18+ and npm
- MQTT Broker (optional, included in docker-compose)

### Installation

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

### Development URLs

- Dev Server: http://localhost:5173
- MQTT Broker (if using docker-compose): ws://localhost:9001

## Configuration

### MQTT Settings

The app connects to an MQTT broker for publishing production line metrics:

- **Broker**: Configurable in Settings (default: `devarm64.local`)
- **Port**: WebSocket port (default: `9001`)
- **Topic Structure**: `{enterprise}/{site}/{area}/{line}/{cell}/Common/{metric}`

### ISA-95 Structure

Production lines are organized using the ISA-95 standard:

1. **Enterprise** - Top-level organization
2. **Site** - Physical location or factory
3. **Area** - Production area within a site
4. **Line** - Specific production line
5. **Cell** - Individual work cell or machine

### Data Persistence

All configurations are automatically saved to browser localStorage:

- Production line configurations
- ISA-95 settings
- Theme preferences
- MQTT connection settings
- UI state (pane sizes, expanded groups)

**Export/Import**: Use the Settings panel to export configuration as JSON or import from a file.

## Project Structure

```
production-simulator/
├── public/              # Static assets
├── src/
│   ├── components/      # React components
│   │   ├── MetricsDisplay.tsx
│   │   ├── PersistentUNSTree.tsx
│   │   └── UNSClient.tsx
│   ├── interops/        # External integrations
│   │   └── mqttInterop.ts
│   ├── styles/          # CSS stylesheets
│   │   ├── App.css
│   │   └── metrics.css
│   ├── App.tsx          # Main application component
│   └── main.tsx         # Application entry point
├── mosquitto/           # MQTT broker configuration
│   └── config/
│       └── mosquitto.conf
├── Dockerfile           # Production Docker image
├── docker-compose.yml   # Full stack deployment
├── nginx.conf           # Nginx configuration for production
└── package.json         # Dependencies and scripts
```

## Usage

### Adding Production Lines

1. Click "Add Line" button
2. Configure ISA-95 hierarchy in the card settings
3. Click "Save Settings" to apply grouping
4. Enable "Publish to broker" to send metrics via MQTT

### Metrics

Each production line tracks:

- **Outfeed**: Total items produced
- **Defects**: Total defective items
- **Speed**: Production speed (pieces/min)
- **Run Signal**: ON/OFF status
- **Alarm ID**: Current alarm code when stopped

### Grouping

Production lines are automatically grouped into collapsible panes based on their ISA-95 configuration. Click pane headers to expand/collapse hierarchical levels.

## Performance Optimizations

- **Memoization**: React.memo, useMemo, useCallback for optimal re-rendering
- **Single Simulation Loop**: Centralized interval for all production lines
- **View Persistence**: Components stay mounted, CSS display toggle for navigation
- **Optimized CSS**: Removed expensive backdrop-filters, specific property transitions

## License

MIT

## Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```
