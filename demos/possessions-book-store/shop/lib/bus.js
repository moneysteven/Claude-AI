// One in-process signal: "orders changed". The staff screens listen through
// /staff/stream (Server-Sent Events), so a paid website order shows up at once.
const { EventEmitter } = require('node:events');
const bus = new EventEmitter();
bus.setMaxListeners(200);
module.exports = bus;
