const { Schema } = require('@colyseus/schema');
const { defineTypes } = require('@colyseus/schema');

class PlayerState extends Schema {}
defineTypes(PlayerState, {
  sessionId: 'string',
  name: 'string',
  color: 'string',
  hairColor: 'string',
  skinColor: 'string',
  gender: 'string',
  outfit: 'string',
  accessory: 'string',
  x: 'float32',
  y: 'float32',
  z: 'float32',
  rotation: 'float32',
  anim: 'string',
  facing: 'int8',
  isHost: 'boolean',
  joinedAt: 'number',
});

module.exports = { PlayerState };
