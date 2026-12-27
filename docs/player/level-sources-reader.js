// Both readers accept only the chosen observer's notebook and the instrument calibration.
globalThis.lirSourceReader = (() => {
  const opcodes = hex => Array.from(hex.match(/../g) || [], b => parseInt(b, 16) & 7);
  const count = (a, n) => a.reduce((sum, op) => sum + (op === n), 0);
  function net(ops, reader, peer) {
    return count(ops, 3 + reader.inbound.indexOf(peer)) - count(ops, reader.outbound.indexOf(peer));
  }
  function dose(book, reader, u) {
    const peer = 5 - u;
    const science = opcodes(book.science);
    const marker = opcodes(book.marker);
    const direct = 3 + reader.inbound.indexOf(peer);
    const received = marker.indexOf(direct), sent = marker.indexOf(reader.outbound.indexOf(peer));
    if (received < 0 || sent < 0) throw Error('Incomplete clock exchange');
    const credit = science.reduce((n, op) => n + (op >= 3), 0);
    const contacts = u === 0 ? [3,7] : [12,14];
    const nets = contacts.map(v => net(science, reader, v));
    const receiptCredit = reader.credit + credit + marker.slice(0, received+1).filter(op => op >= 3).length;
    const receiptVersion = reader.version + science.length + received + 1;
    if (receiptCredit !== book.ticket.receiptCredit || receiptVersion !== book.ticket.receiptVersion) throw Error('Unmatched ticket');
    return {nets, credit, contacts, close:reader.credit + credit, ops:science,
      peerClose:book.ticket.issueCredit - Number(sent < received), sentFirst:sent < received};
  }
  const floor = (n, d) => n / d - (n < 0n && n % d !== 0n ? 1n : 0n);
  function intervals(sites, coefficients, channels, observed) {
    const weights = channels.map((channel, i) => {
      const {d,beta,rho,gamma} = coefficients[channel];
      const D = BigInt(d), R = BigInt(rho);
      const target = 3n*D*100000000n*BigInt(observed[i]), offset = D*BigInt(gamma) + R*BigInt(beta);
      return {channel, factor:3n*D, rate:3n*R, below:target-offset, above:-target-offset};
    });
    const survivors = new Map();
    for (const site of sites) {
      let low = 1n, high = null, valid = true;
      const b = BigInt(site[5]);
      for (const {channel,factor,rate,below,above} of weights) {
        const center = factor*BigInt(site[6+channel]), slope = rate*b;
        for (const [a,c] of [[center+slope,below],[-center+slope,above]]) {
          if (a > 0n) {
            const bound = -floor(-c,a);
            if (bound > low) low = bound;
          } else if (a < 0n) {
            const bound = floor(-c,-a);
            if (high === null || bound < high) high = bound;
          } else if (c > 0n) valid = false;
        }
        if (!valid || (high !== null && low > high)) break;
      }
      if (valid && (high === null || low <= high)) survivors.set(site[0], [low,high]);
    }
    return survivors;
  }
  function message(book, u) {
    const direct = 3 + book.inbound.indexOf(5-u), send = book.outbound.indexOf(5-u);
    const science = opcodes(book.science);
    const own = (u === 0 ? [3,7] : [12,14]).map(v => net(science, book, v));
    const markers = book.markers.map(({words,deliveredStamp}, i) => {
      const ops = opcodes(words), recv = ops.indexOf(direct), sent = ops.indexOf(send);
      if (recv < 0 || sent < 0) throw Error('Missing marker');
      return {version:book.clock[i][0], credit:book.clock[i][1], paid:deliveredStamp,
        close:deliveredStamp - Number(sent < recv)};
    });
    const k = count(opcodes(book.betweenMarkers), direct);
    const center = 3*k - (markers[1].close - markers[0].close) - 3;
    const m = Math.floor((center+2)/5), report = m % 2 ? -(m+1)/2 : m/2;
    if (m < 0 || Math.abs(center-5*m)>2) throw Error('No valid integer message');
    const triple = u === 0 ? [...own,report] : [report,net(science,book,0)-report,own[0]];
    return {own,markers,k,center,m,report,triple};
  }
  return {dose, intervals, message};
})();
