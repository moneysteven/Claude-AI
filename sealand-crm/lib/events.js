// Things that happen to records, for parts of the CRM that react to them
// (the QuickBooks sync sends new customers, won deals and recorded sales to
// QuickBooks). Records that arrive *from* QuickBooks are written without
// these events, so nothing is ever sent back where it came from.
//
//   customer.saved  { customer, user, created }
//   deal.won        { deal, user }
//   sale.created    { sale, user }

const { EventEmitter } = require("events");

const bus = new EventEmitter();

// A listener's mistake must never stop the save that triggered it.
function emit(name, payload) {
  for (const listener of bus.listeners(name)) {
    try {
      listener(payload);
    } catch (err) {
      console.error(`[events] ${name} listener failed:`, err.message);
    }
  }
}

module.exports = { on: bus.on.bind(bus), emit };
