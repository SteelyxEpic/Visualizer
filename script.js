const file = document.getElementById("file"); // file uploader
const audio = document.getElementById("audio"); // you play audio through this
const click = document.getElementById("click"); // you play audio through this
const canvas = document.getElementById("canvas"); // the tag we draw our visualizer to
const canvasgame = document.getElementById("game");
const ctx = canvas.getContext("2d"); // allows us to draw to the canvas
const ctxgame = canvasgame.getContext("2d"); // allows us to draw to the game canvas
ctx.globalAlpha = 0.35;
let audioCtx; // lets us interact with the browser's audio
let analyzer; // the audio analyzer!
let data; // frequency data

    const lanes = [
      { key: "a",  x: 60,  color: "#c24b99", label: "left.png" },
      { key: "s",  x: 150, color: "#00ffff", label: "down.png" },
      { key: "w",    x: 240, color: "#12fa05", label: "up.png" },
      { key: "d", x: 330, color: "#f9393f", label: "right.png" }
    ];
lanes.forEach(lane => {
      const img = new Image();
  img.src = lane.label;
  lane.img = img
  });
    const targetY = 80;
    const speed = 4;
    let score = 0;
    let notes = [];
    let chart = []; // holds { hitTime, lane, hit, missed }

const spawnY = canvasgame.height + 30;
const scrollSpeed = 400; // pixels per second
const travelTime = (spawnY - targetY) / scrollSpeed; // seconds it takes a note to reach targetY
const hitWindow = 0.16; // +/- 160ms hit window



// 1. Pre-scan the entire song for beats as soon as it is uploaded
file.onchange = async () => {
  if (!file.files.length) return;

  const selectedFile = file.files[0];
  audio.src = URL.createObjectURL(selectedFile);
  score = 0;
  chart = [];

  if (!audioCtx) audioCtx = new AudioContext();

  // Decode the audio file into raw waveform samples
  const arrayBuffer = await selectedFile.arrayBuffer();
  const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  const channelData = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;

  // Analyze the song in 0.05-second chunks to find volume peaks
  const step = Math.floor(sampleRate * 0.05);
  const minGap = 0.15; // minimum seconds between spawned notes
  let lastNoteTime = 0;

  for (let i = 0; i < channelData.length; i += step) {
    let peak = 0;
    for (let j = 0; j < step && i + j < channelData.length; j++) {
      const val = Math.abs(channelData[i + j]);
      if (val > peak) peak = val;
    }

    const timeInSeconds = i / sampleRate;

    // Wait at least `travelTime` at the start so early notes have time to scroll up
    if (peak > 0.5 && timeInSeconds > travelTime && timeInSeconds - lastNoteTime >= minGap) {
      let firstLane;
      if (chart.length > 0) {
        do {
          firstLane = Math.floor(Math.random() * 4);
        } while (firstLane === chart[chart.length - 1].lane);}
        else{
             firstLane = Math.floor(Math.random() * 4);
        }
        chart.push({
        hitTime: timeInSeconds,
        lane: firstLane,
        hit: false,
        missed: false
      });
      if (peak > 0.85) {
        let secondLane;
        do {
          secondLane = Math.floor(Math.random() * 4);
        } while (secondLane === chart[chart.length - 1].lane); // ensure it's a different lane
        chart.push({
          hitTime: timeInSeconds,
          lane: secondLane,
          hit: false,
          missed: false
        });
      }
      lastNoteTime = timeInSeconds;
    }
  }
};

function resetChart() {
  score = 0;
  for (const n of chart) {
    n.hit = false;
    n.missed = false;
  }
}

// Reset notes if the user replays from the start after the song ends
audio.onplay = () => {
    resetChart();

  if (!audioCtx) {
    audioCtx = new AudioContext();
  }

  if (!analyzer) {
    const source = audioCtx.createMediaElementSource(audio);
    analyzer = audioCtx.createAnalyser();

    source.connect(analyzer);
    analyzer.connect(audioCtx.destination);

    analyzer.fftSize = 128;
    data = new Uint8Array(analyzer.frequencyBinCount);

    draw();
  }

  audioCtx.resume();
};

// Also reset notes if the user drags the audio scrubber back to the start
audio.onseeked = () => {
  if (audio.currentTime < 0.2) {
    resetChart();
  }
};


function draw() { // define a function called 'draw'
    analyzer.getByteFrequencyData(data);

    ctx.clearRect(0, 0, canvas.width, canvas.height); // clear any other rectangles

    const barWidth = canvas.width / data.length; // define a bar width
    for (let i = 0; i < data.length; i++) { // loop through all frequencies in our data
        const height = data[i];
        ctx.fillStyle = `hsl(${(i / data.length) * 360}, 100%, 50%)`;
        ctx.fillRect(
            i * barWidth,
            canvas.height - height,
            barWidth - 1,
            height
        ); // create one bar!
    }
    requestAnimationFrame(draw);
}

    // Handle key presses
window.addEventListener("keydown", (e) => {
  const laneIndex = lanes.findIndex(l => l.key === e.key);
  if (laneIndex === -1) return;

  const songTime = audio.currentTime;
  const note = chart.find(n =>
    !n.hit &&
    !n.missed &&
    n.lane === laneIndex &&
    Math.abs(n.hitTime - songTime) <= hitWindow
  );

  if (note) {
    click.currentTime = 0;
    click.play();
    note.hit = true;
    score += 100;
  }
});

function update() {
  ctxgame.clearRect(0, 0, canvasgame.width, canvasgame.height);
  lanes.forEach(lane => {
    if (lane.img.complete && lane.img.naturalWidth > 0) {
      ctxgame.drawImage(lane.img, lane.x - 25, targetY - 25, 50, 50);
    }
    ctxgame.strokeStyle = lane.color;
    ctxgame.lineWidth = 3;
    ctxgame.beginPath();
    ctxgame.arc(lane.x, targetY, 25, 0, Math.PI * 2);
    ctxgame.stroke();

    ctxgame.fillStyle = "#fff";
  });

  const songTime = audio.currentTime;

  for (const n of chart) {
    if (n.hit || n.missed) continue;

    // Wait until the note enters the early-spawn lookahead window
    if (songTime < n.hitTime - travelTime) continue;

    if (songTime > n.hitTime + hitWindow) {
      n.missed = true;
      continue;
    }

    // Exact Y position so the note hits targetY at n.hitTime
    const y = targetY + (n.hitTime - songTime) * scrollSpeed;
    const lane = lanes[n.lane];
    ctxgame.fillStyle = lane.color + "66";
    ctxgame.beginPath();
    ctxgame.arc(lane.x, y, 22, 0, Math.PI * 2);
    ctxgame.fill();
  }

  requestAnimationFrame(update);
}

update();