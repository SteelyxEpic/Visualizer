const file = document.getElementById("file"); // file uploader
const audio = document.getElementById("audio"); // you play audio through this
const click = document.getElementById("click"); // you play audio through this
const canvas = document.getElementById("canvas"); // the tag we draw our visualizer to
const canvasgame = document.getElementById("game");
const ctx = canvas.getContext("2d"); // allows us to draw to the canvas
const ctxgame = canvasgame.getContext("2d"); // allows us to draw to the game canvas

const auto = document.getElementById("Autoplay");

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
let chart = [];

const spawnY = canvasgame.height + 30;
const scrollSpeed = 400; 
const travelTime = (spawnY - targetY) / scrollSpeed;
const hitWindow = 0.16; 



file.onchange = async () => {
  if (!file.files.length) return;

  const selectedFile = file.files[0];
  audio.src = URL.createObjectURL(selectedFile);
  score = 0;
  chart = [];

  if (!audioCtx) audioCtx = new AudioContext();

  const arrayBuffer = await selectedFile.arrayBuffer();
  const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
  const channelData = audioBuffer.getChannelData(0);
  const sampleRate = audioBuffer.sampleRate;

  const step = Math.floor(sampleRate * 0.1);
  const minGap = 0.15; 
  let lastNoteTime = 0;
  let x = 0;
  let total = 0;
  for (let i = 0; i < channelData.length; i += step) {
    let peak = 0;
    for (let j = 0; j < step && i + j < channelData.length; j++) {
      const val = Math.abs(channelData[i + j]);
      if (val > peak) peak = val;
    }
    total += peak;
    x++;
  }
  const average = total/x;
  console.log(average)
  for (let i = 0; i < channelData.length; i += step) {
    let peak = 0;
    for (let j = 0; j < step && i + j < channelData.length; j++) {
      const val = Math.abs(channelData[i + j]);
      if (val > peak) peak = val;
    }

    const timeInSeconds = i / sampleRate;
    if (peak > average && timeInSeconds > travelTime && timeInSeconds - lastNoteTime >= minGap) {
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
        missed: false,
        sound: peak
      });
      if (peak > average + 0.25) {
        let secondLane;
        do {
          secondLane = Math.floor(Math.random() * 4);
        } while (secondLane === chart[chart.length - 1].lane);
        chart.push({
          hitTime: timeInSeconds,
          lane: secondLane,
          hit: false,
          missed: false,
        sound: peak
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
            0,
            barWidth - 1,
            height
        ); // create one bar!
    }
    requestAnimationFrame(draw);
}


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
    ctxgame.fillStyle = "#16415e3b";
    ctxgame.strokeStyle = lane.color;
    ctxgame.lineWidth = 3;
    ctxgame.beginPath();
     ctxgame.fillRect(
            lane.x - 28,
            0,
            56,
            1000
        );
    if (lane.img.complete && lane.img.naturalWidth > 0) {
      ctxgame.drawImage(lane.img, lane.x - 25, targetY - 25, 50, 50);
    }
    ctxgame.arc(lane.x, targetY, 25, 0, Math.PI * 2);
    ctxgame.stroke();

  });

  const songTime = audio.currentTime;

  for (const n of chart) {
    if (n.hit || n.missed) continue;


    if (songTime < n.hitTime - travelTime) continue;
    if (Math.abs(n.hitTime - songTime) <= 0.05 && auto.checked) {
    click.volume = Math.min(n.sound, 1);
    click.currentTime = 0;
    click.play();
    n.hit = true;
    continue;
    }
    if (songTime > n.hitTime + hitWindow) {
      n.missed = true;
      continue;
    }


    const y = targetY + (n.hitTime - songTime) * scrollSpeed;
    const lane = lanes[n.lane];
    ctxgame.fillStyle = lane.color + "b6";
    ctxgame.beginPath();
    ctxgame.arc(lane.x, y, 22, 0, Math.PI * 2);
    ctxgame.fill();
  }

  requestAnimationFrame(update);
}

update();