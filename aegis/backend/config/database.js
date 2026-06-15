// backend/config/database.js
const mongoose = require('mongoose');

const DB_STATES = {
  0: 'DISCONNECTED',
  1: 'CONNECTED',
  2: 'CONNECTING',
  3: 'DISCONNECTING',
};

const connectionConfig = {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
  minPoolSize: 2,
  heartbeatFrequencyMS: 10000,
};

let isConnected = false;

async function connectDatabase(io = null) {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/aegis_db';

  const emit = (event, data) => {
    if (io) io.emit('db:event', { event, data, ts: Date.now() });
  };

  mongoose.connection.on('connecting', () => {
    emit('connecting', { msg: 'Establishing database connection...' });
  });
  mongoose.connection.on('connected', () => {
    isConnected = true;
    emit('connected', { msg: 'MongoDB connected', uri: uri.replace(/\/\/.*@/, '//***@') });
  });
  mongoose.connection.on('disconnected', () => {
    isConnected = false;
    emit('disconnected', { msg: 'MongoDB disconnected' });
  });
  mongoose.connection.on('error', (err) => {
    emit('error', { msg: err.message });
  });
  mongoose.connection.on('reconnected', () => {
    isConnected = true;
    emit('reconnected', { msg: 'MongoDB reconnected' });
  });

  try {
    await mongoose.connect(uri, connectionConfig);
    return { success: true, state: 'connected' };
  } catch (err) {
    // Use in-memory mode for demo if MongoDB unavailable
    console.log('[DB] MongoDB unavailable — running in DEMO mode (in-memory)');
    return { success: false, state: 'demo', error: err.message };
  }
}

function getDbStatus() {
  const state = mongoose.connection.readyState;
  return {
    state,
    label: DB_STATES[state] || 'UNKNOWN',
    connected: state === 1,
    host: mongoose.connection.host || 'N/A',
    name: mongoose.connection.name || 'N/A',
    models: Object.keys(mongoose.modelNames ? mongoose.modelNames() : {}),
  };
}

module.exports = { connectDatabase, getDbStatus, isConnected: () => isConnected };
