import ws from 'k6/ws';
import { check } from 'k6';

export const options = {
  vus: 50,
  duration: '20s',
};

export default function () {
  const url = __ENV.WS_URL || 'ws://127.0.0.1:4000/ws?matchId=demo&since=0';
  const res = ws.connect(url, {}, function (socket) {
    let lastSeq = 0;

    socket.on('message', (data) => {
      const msg = JSON.parse(data);
      if (msg.type === 'ball') {
        check(msg, {
          'sequence strictly increases': (m) => m.seq > lastSeq,
        });
        lastSeq = msg.seq;
      }
    });

    socket.setTimeout(() => {
      socket.close();
    }, 15000);
  });

  check(res, { 'connected with 101': (r) => r && r.status === 101 });
}
