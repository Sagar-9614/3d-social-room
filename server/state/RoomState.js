const { Schema } = require('@colyseus/schema');
const { defineTypes, MapSchema } = require('@colyseus/schema');
const { PlayerState } = require('./PlayerState');

class RoomState extends Schema {}
defineTypes(RoomState, {
  roomId: 'string',
  createdAt: 'number',
  players: { map: PlayerState },
  maxPlayers: 'uint8',
});

module.exports = { RoomState, MapSchema };
