// SOVRN Studio core: every customise setting, its allowed values, and the CSS it turns into.
// Nothing here touches the page, so it can be tested with plain node (see test/core.test.js).
// Rule: a setting left at its default adds no CSS, so an untouched SOVRN looks exactly as designed.
(function (root) {
  const TABS = [
    ['themes', 'Themes'], ['shape', 'Shape'], ['colour', 'Colours'], ['bg', 'Background'], ['text', 'Text'], ['layout', 'Layout'], ['bar', 'Player bar'],
    ['home', 'Home'], ['lyrics', 'Lyrics'], ['vis', 'Visualizer'], ['motion', 'Motion'], ['edit', 'Pick and edit'],
    ['sound', 'Sound'], ['play', 'Playback'], ['keys', 'Shortcuts'], ['app', 'App'], ['acct', 'Account'], ['backup', 'Backup'], ['about', 'About'],
  ];
  const HOME = [['hsP', 'Your playlists'], ['hs0', 'Your mixes'], ['hs1', 'Top albums'], ['hs3', 'Jump back in'], ['hs4', 'Most listened of all time'], ['hs5', 'Your favorites']];
  const SIDE = [['home', 'Home'], ['srchbtn', 'Search'], ['pls', 'Playlists'], ['locbtn', 'Local songs'], ['ytrec', 'Recommended'], ['statbtn', 'Your stats']];
  const CTL = [['shuf', 'Shuffle'], ['prev', 'Previous'], ['pp', 'Play'], ['next', 'Next'], ['rep', 'Repeat']];
  const ICONS = [['lvb', 'Lyrics'], ['vbtn', 'Video'], ['fav', 'Like'], ['addpl', 'Add to playlist']];
  const VIS = [[99, 'Disc'], [4, 'Wave'], [16, 'Black hole'], [1, 'Rings'], [2, 'Bars'], [5, 'Pulse'], [6, 'Tunnel'], [7, 'Helix'], [3, 'Galaxy'], [8, 'Sunburst'], [9, 'Ripples'], [10, 'Curtains'], [11, 'Whirlpool'], [12, 'Heartbeat'], [13, 'Fireworks'], [14, 'Halo'], [15, 'Rain'], [17, 'Kaleidoscope']];
  const all = L => L.map(x => x[0]);

  // t: toggle | range | pick | colour | font | words | items | file | hour
  // beh: 1 marks how the app behaves (kept out of shared themes). serp: 1 marks a setting only the Serpantinum design has.
  const D = [];
  const add = (tab, head, rows) => rows.forEach(r => D.push(Object.assign({ tab, head }, r)));

  add('themes', 'Design', [
    { k: 'skin', t: 'pick', n: 'Built on', d: 'serp', o: [['serp', 'Serpantinum'], ['classic', 'Classic']], h: 'Every theme works on both.' },
  ]);

  add('shape', 'Corners', [
    { k: 'round', t: 'range', n: 'Curve', d: 160, a: 0, z: 400, s: 5, u: '%', h: '100% is like your desktop.' },
    { k: 'cs', t: 'pick', n: 'How corners are cut', d: 'round', o: [['round', 'Round'], ['squircle', 'Smooth'], ['bevel', 'Cut off'], ['scoop', 'Scooped'], ['notch', 'Notched']], serp: 1 },
    { k: 'rPan', t: 'range', n: 'Panels', d: -1, a: -1, z: 60, u: 'px', zero: 'Same', serp: 1 },
    { k: 'rBtn', t: 'range', n: 'Buttons', d: -1, a: -1, z: 30, u: 'px', zero: 'Same', serp: 1 },
    { k: 'rArt', t: 'range', n: 'Covers', d: -1, a: -1, z: 60, u: 'px', zero: 'Same', serp: 1 },
    { k: 'rMen', t: 'range', n: 'Menus and windows', d: -1, a: -1, z: 60, u: 'px', zero: 'Same', serp: 1 },
    { k: 'rSw', t: 'range', n: 'Switches and sliders', d: 12, a: 0, z: 12, u: 'px', serp: 1 },
  ]);
  add('shape', 'Panels', [
    { k: 'gap', t: 'range', n: 'Space around panels', d: 10, a: 0, z: 40, u: 'px', serp: 1 },
    { k: 'pOp', t: 'range', n: 'Panel strength', d: 42, a: 0, z: 100, u: '%', serp: 1 },
    { k: 'bOp', t: 'range', n: 'Button strength', d: -1, a: -1, z: 100, u: '%', zero: 'Desktop', serp: 1 },
    { k: 'edge', t: 'range', n: 'Outline', d: 0, a: 0, z: 4, s: 0.5, u: 'px', zero: 'Off', serp: 1 },
    { k: 'edgeCol', t: 'pick', n: 'Outline colour', d: 'soft', o: [['soft', 'Quiet'], ['ac', 'Accent'], ['fg', 'Text']], not: ['edge', 0], serp: 1 },
    { k: 'shade', t: 'range', n: 'Shadow', d: 0, a: 0, z: 100, u: '%', zero: 'Off', serp: 1 },
    { k: 'icW', t: 'range', n: 'Icon lines', d: 2, a: 1, z: 3.5, s: 0.1, u: 'px', serp: 1 },
  ]);
  add('shape', 'Page buttons', [
    { k: 'shape', t: 'toggle', n: 'Morphing shapes', d: true, h: 'The open page gets a flower that slowly turns and changes shape.', serp: 1 },
    { k: 'shAct', t: 'pick', n: 'Shape of the open page', d: 'mix', o: [['mix', 'Changing'], ['8', 'Clover'], ['10', 'Flower'], ['3', 'Hexagon'], ['6', 'Pentagon'], ['5', 'Diamond'], ['4', 'Square'], ['0', 'Circle']], if: ['shape', true], serp: 1 },
    { k: 'shV', t: 'range', n: 'Change speed', d: 100, a: 0, z: 400, s: 10, u: '%', zero: 'Never', if: ['shape', true], serp: 1 },
    { k: 'shTurn', t: 'toggle', n: 'Slowly turn', d: true, if: ['shape', true], serp: 1 },
  ]);
  add('shape', 'Loading', [
    { k: 'load', t: 'pick', n: 'Loading animation', d: 'morph', o: [['morph', 'Shape shift'], ['eq', 'Equalizer'], ['ring', 'Ring']], serp: 1 },
    { k: 'loadV', t: 'range', n: 'Speed', d: 100, a: 30, z: 300, s: 5, u: '%', serp: 1 },
    { k: 'loadSz', t: 'range', n: 'Size', d: 100, a: 50, z: 250, s: 5, u: '%', serp: 1 },
  ]);

  add('colour', 'Accent', [
    { k: 'acMode', t: 'pick', n: 'Accent colour from', d: 'auto', o: [['auto', 'Desktop'], ['cover', 'Song cover'], ['custom', 'My own']], h: 'Buttons, highlights and the glass tint use this colour.' },
    { k: 'ac', t: 'colour', n: 'Accent', d: '#8b7cf6', if: ['acMode', 'custom'] },
  ]);
  add('colour', 'Everything else', [
    { k: 'fg', t: 'colour', n: 'Text and icons', d: '#ffffff', h: 'A dark colour here gives you a light theme.' },
    { k: 'sfMode', t: 'pick', n: 'Panels', d: 'auto', o: [['auto', 'Desktop'], ['custom', 'My own']] },
    { k: 'sf', t: 'colour', n: 'Panel colour', d: '#0e0e16', if: ['sfMode', 'custom'] },
    { k: 'ttMode', t: 'pick', n: 'Home headings', d: 'auto', o: [['auto', 'Desktop'], ['ac', 'Accent'], ['fg', 'Text'], ['custom', 'My own']] },
    { k: 'tt1', t: 'colour', n: 'First half', d: '#f4a259', if: ['ttMode', 'custom'] },
    { k: 'tt2', t: 'colour', n: 'Second half', d: '#8cb369', if: ['ttMode', 'custom'] },
  ]);
  add('colour', 'Glass', [
    { k: 'tint', t: 'range', n: 'Window tint', d: 0, a: 0, z: 100, u: '%', h: 'How strongly the accent colours the window.' },
    { k: 'blur', t: 'range', n: 'Glass softness', d: 28, a: 0, z: 80, u: 'px', h: 'Needs "Glass blur" switched on.' },
  ]);

  add('bg', 'What is behind SOVRN', [
    { k: 'bg', t: 'pick', n: 'Background', d: 'glass', o: [['glass', 'See-through'], ['solid', 'One colour'], ['grad', 'Gradient'], ['cover', 'Song cover'], ['image', 'Picture'], ['video', 'Video'], ['aurora', 'Aurora']] },
    { k: 'wOp', t: 'range', n: 'How solid', d: 0, a: 0, z: 100, u: '%', zero: 'Desktop', if: ['bg', 'glass'], serp: 1 },
    { k: 'bgCol', t: 'colour', n: 'Colour', d: '#11131c', if: ['bg', 'solid'] },
    { k: 'g1', t: 'colour', n: 'Gradient start', d: '#1b1035', if: ['bg', 'grad'] },
    { k: 'g2', t: 'colour', n: 'Gradient middle', d: '#4a1d4f', if: ['bg', 'grad'] },
    { k: 'g3', t: 'colour', n: 'Gradient end', d: '#0f3a4f', if: ['bg', 'grad'] },
    { k: 'gAng', t: 'range', n: 'Direction', d: 135, a: 0, z: 360, u: '°', if: ['bg', 'grad'] },
    { k: 'gFlow', t: 'toggle', n: 'Let the gradient drift', d: false, if: ['bg', 'grad'] },
    { k: 'bgImg', t: 'file', n: 'Picture', d: '', kind: 'image', if: ['bg', 'image'] },
    { k: 'bgVid', t: 'file', n: 'Video', d: '', kind: 'video', if: ['bg', 'video'], h: 'Plays silently on a loop.' },
    { k: 'bgFit', t: 'pick', n: 'Fit', d: 'cover', o: [['cover', 'Fill'], ['contain', 'Whole picture'], ['tile', 'Tile']], if: ['bg', 'image'] },
    { k: 'bgOp', t: 'range', n: 'Strength', d: 100, a: 5, z: 100, u: '%', if: ['bg', 'solid', 'grad', 'cover', 'image', 'video'], h: 'Lower it to let your desktop show through.' },
    { k: 'bgBlur', t: 'range', n: 'Blur', d: 0, a: 0, z: 100, u: 'px', if: ['bg', 'image', 'video'] },
    { k: 'cvBlur', t: 'range', n: 'Blur', d: 60, a: 0, z: 120, u: 'px', if: ['bg', 'cover'] },
    { k: 'bgDim', t: 'range', n: 'Darken', d: 30, a: 0, z: 95, u: '%', if: ['bg', 'cover', 'image', 'video'] },
    { k: 'bgSat', t: 'range', n: 'Colour strength', d: 100, a: 0, z: 250, u: '%', if: ['bg', 'cover', 'image', 'video'] },
    { k: 'bgMove', t: 'toggle', n: 'Slow drift', d: false, if: ['bg', 'cover', 'image'] },
    { k: 'bgBeat', t: 'toggle', n: 'Pulse with the bass', d: false, if: ['bg', 'solid', 'grad', 'cover', 'image', 'video'] },
  ]);
  add('bg', 'On top of it', [
    { k: 'fx', t: 'pick', n: 'Particles', d: 'none', o: [['none', 'None'], ['snow', 'Snow'], ['stars', 'Stars'], ['fire', 'Fireflies'], ['bubble', 'Bubbles'], ['rain', 'Rain'], ['sakura', 'Petals'], ['note', 'Notes'], ['ember', 'Embers'], ['snake', 'Snake']] },
    { k: 'fxN', t: 'range', n: 'How many', d: 70, a: 5, z: 300, u: '', not: ['fx', 'none'] },
    { k: 'fxS', t: 'range', n: 'Size', d: 100, a: 40, z: 300, u: '%', not: ['fx', 'none'] },
    { k: 'fxV', t: 'range', n: 'Speed', d: 100, a: 10, z: 400, u: '%', not: ['fx', 'none'] },
    { k: 'fxCol', t: 'pick', n: 'Colour', d: 'own', o: [['own', 'Natural'], ['ac', 'Accent'], ['fg', 'Text']], not: ['fx', 'none'] },
    { k: 'fxBeat', t: 'toggle', n: 'React to the music', d: true, not: ['fx', 'none'] },
    { k: 'grain', t: 'range', n: 'Film grain', d: 0, a: 0, z: 100, u: '%' },
    { k: 'vig', t: 'range', n: 'Dark edges', d: 0, a: 0, z: 100, u: '%' },
  ]);

  add('text', 'Fonts', [
    { k: 'font', t: 'font', n: 'Everything', d: '' },
    { k: 'hFont', t: 'font', n: 'Section headings', d: '' },
    { k: 'tFont', t: 'font', n: 'Home title', d: '' },
  ]);
  add('text', 'Size and shape', [
    { k: 'zoom', t: 'range', n: 'Size of everything', d: 85, a: 60, z: 180, s: 5, u: '%' },
    { k: 'hSize', t: 'range', n: 'Section headings', d: 19, a: 14, z: 60, u: 'px' },
    { k: 'track', t: 'range', n: 'Letter spacing', d: 0, a: -1, z: 5, s: 0.1, u: 'px' },
    { k: 'wave', t: 'toggle', n: 'Wavy headings', d: false },
    { k: 'lower', t: 'pick', n: 'Letters', d: 'none', o: [['none', 'As written'], ['lowercase', 'all small'], ['uppercase', 'ALL BIG']] },
  ]);

  add('layout', 'Side buttons', [
    { k: 'side', t: 'pick', n: 'Where', d: 'left', o: [['left', 'Left'], ['right', 'Right'], ['top', 'Top']] },
    { k: 'sideV', t: 'pick', n: 'Line up', d: 'top', o: [['top', 'Top'], ['mid', 'Middle'], ['bot', 'Bottom']], if: ['side', 'left', 'right'] },
    { k: 'sideSz', t: 'range', n: 'Size', d: 100, a: 70, z: 170, u: '%' },
    { k: 'sideGap', t: 'range', n: 'Space between', d: 6, a: 0, z: 30, u: 'px' },
    { k: 'sideLab', t: 'toggle', n: 'Show names', d: false },
    { k: 'sideBox', t: 'toggle', n: 'Panel behind them', d: true },
    { k: 'sideAuto', t: 'toggle', n: 'Hide until the mouse is near', d: false },
    { k: 'logo', t: 'toggle', n: 'Logo', d: true },
    { k: 'sideIt', t: 'items', n: 'Buttons', d: all(SIDE), o: SIDE, keep: ['home'] },
  ]);
  add('layout', 'Pages', [
    { k: 'dens', t: 'pick', n: 'Song lists', d: 'norm', o: [['tight', 'Compact'], ['norm', 'Normal'], ['wide', 'Roomy']] },
    { k: 'wide', t: 'range', n: 'Widest page', d: 0, a: 0, z: 2400, s: 50, u: 'px', zero: 'Full', h: 'Keeps pages in the middle on big screens.' },
    { k: 'scroll', t: 'pick', n: 'Scroll bars', d: 'thin', o: [['none', 'Hidden'], ['thin', 'Thin'], ['wide', 'Wide']] },
  ]);
  add('layout', 'Playlist covers', [
    { k: 'tile', t: 'range', n: 'Cover size', d: 150, a: 90, z: 320, u: 'px' },
    { k: 'tileList', t: 'toggle', n: 'Show playlists as a list', d: false },
  ]);

  add('bar', 'Shape', [
    { k: 'barPos', t: 'pick', n: 'Where', d: 'bottom', o: [['bottom', 'Bottom'], ['top', 'Top']] },
    { k: 'barDock', t: 'toggle', n: 'Stick to the window edge', d: false },
    { k: 'barW', t: 'range', n: 'Width', d: 100, a: 55, z: 100, u: '%', if: ['barDock', false] },
    { k: 'barH', t: 'range', n: 'Height', d: 90, a: 66, z: 150, u: 'px' },
    { k: 'barR', t: 'range', n: 'Corners', d: -1, a: -1, z: 75, u: 'px', zero: 'Same', if: ['barDock', false] },
    { k: 'barLook', t: 'pick', n: 'Look', d: 'glass', o: [['glass', 'Normal'], ['solid', 'Solid'], ['line', 'Outline'], ['clear', 'Clear'], ['cover', 'Song cover']] },
    { k: 'barOp', t: 'range', n: 'Strength', d: 100, a: 0, z: 100, u: '%', if: ['barLook', 'solid', 'cover'] },
    { k: 'barShine', t: 'toggle', n: 'Moving light on the edge', d: true, if: ['barLook', 'glass'] },
    { k: 'shineV', t: 'range', n: 'Light speed', d: 100, a: 20, z: 400, s: 5, u: '%', if: ['barShine', true], serp: 1 },
    { k: 'shineW', t: 'range', n: 'Light thickness', d: 2, a: 1, z: 8, s: 0.5, u: 'px', if: ['barShine', true], serp: 1 },
    { k: 'amb', t: 'range', n: 'Song colours behind it', d: 34, a: 0, z: 100, u: '%', zero: 'Off', if: ['barLook', 'glass'], serp: 1 },
    { k: 'barAuto', t: 'toggle', n: 'Hide until the mouse is near', d: false },
  ]);
  add('bar', 'Cover', [
    { k: 'art', t: 'pick', n: 'Shape', d: 'soft', o: [['soft', 'Rounded'], ['sq', 'Square'], ['disc', 'Circle'], ['vinyl', 'Vinyl'], ['off', 'Hidden']] },
    { k: 'artSpin', t: 'toggle', n: 'Spin while playing', d: false, if: ['art', 'disc', 'vinyl'] },
    { k: 'artSz', t: 'range', n: 'Size', d: 64, a: 40, z: 130, u: 'px', not: ['art', 'off'] },
    { k: 'artGlow', t: 'toggle', n: 'Glow', d: true, not: ['art', 'off'] },
  ]);
  add('bar', 'Buttons', [
    { k: 'ctl', t: 'items', n: 'Middle buttons', d: all(CTL), o: CTL, keep: ['pp'] },
    { k: 'icons', t: 'items', n: 'Next to the song name', d: all(ICONS), o: ICONS },
    { k: 'ctlSz', t: 'range', n: 'Button size', d: 100, a: 70, z: 150, u: '%' },
    { k: 'pp', t: 'pick', n: 'Play button', d: 'ac', o: [['line', 'Outline'], ['fill', 'Filled'], ['ac', 'Accent circle'], ['fg', 'Solid circle']] },
    { k: 'showArtist', t: 'toggle', n: 'Artist name', d: true },
    { k: 'showEq', t: 'toggle', n: 'Equalizer button', d: true },
    { k: 'showQ', t: 'toggle', n: 'Queue button', d: true },
    { k: 'showVol', t: 'toggle', n: 'Volume slider', d: true },
    { k: 'volW', t: 'range', n: 'Volume slider width', d: 200, a: 110, z: 340, u: 'px', if: ['showVol', true] },
  ]);
  add('bar', 'Progress line', [
    { k: 'pg', t: 'pick', n: 'Style', d: 'flow', o: [['flow', 'Flowing'], ['line', 'Line'], ['wave', 'Wave'], ['dash', 'Blocks'], ['dot', 'Dots'], ['edge', 'Along the bar']] },
    { k: 'flH', t: 'range', n: 'Wave height', d: 100, a: 0, z: 200, s: 5, u: '%', zero: 'Flat', if: ['pg', 'flow'] },
    { k: 'flL', t: 'range', n: 'Wave length', d: 100, a: 30, z: 300, s: 5, u: '%', if: ['pg', 'flow'] },
    { k: 'flV', t: 'range', n: 'Wave speed', d: 100, a: 0, z: 400, s: 5, u: '%', zero: 'Still', if: ['pg', 'flow'] },
    { k: 'pgH', t: 'range', n: 'Thickness', d: 5, a: 2, z: 16, u: 'px' },
    { k: 'pgCol', t: 'pick', n: 'Colour', d: 'ac', o: [['fg', 'Text'], ['ac', 'Accent'], ['mix', 'Blend'], ['rain', 'Rainbow'], ['custom', 'My own']] },
    { k: 'pgC', t: 'colour', n: 'Progress colour', d: '#ff7ab8', if: ['pgCol', 'custom'] },
    { k: 'pgKnob', t: 'toggle', n: 'Round handle', d: false, not: ['pg', 'flow', 'wave', 'dash', 'dot'] },
    { k: 'showTime', t: 'toggle', n: 'Times', d: true },
  ]);

  add('home', 'Title', [
    { k: 'hTitle', t: 'pick', n: 'Title', d: 'own', o: [['own', 'Your SOVRN'], ['hello', 'Greeting'], ['clock', 'Clock'], ['text', 'My own words'], ['none', 'None']] },
    { k: 'hName', t: 'words', n: 'Name in the greeting', d: '', max: 30, if: ['hTitle', 'hello'], ph: 'Leave empty for no name' },
    { k: 'hText', t: 'words', n: 'Words', d: '', max: 60, if: ['hTitle', 'text'], ph: 'Type a title' },
    { k: 'h24', t: 'toggle', n: '24-hour clock', d: true, if: ['hTitle', 'clock'] },
    { k: 'tSize', t: 'range', n: 'Title size', d: 30, a: 20, z: 130, u: 'px', not: ['hTitle', 'none'] },
    { k: 'tAlign', t: 'pick', n: 'Title position', d: 'left', o: [['left', 'Left'], ['center', 'Middle'], ['right', 'Right']], not: ['hTitle', 'none'] },
  ]);
  add('home', 'Sections', [
    { k: 'homeIt', t: 'items', n: 'What Home shows', d: all(HOME), o: HOME },
    { k: 'card', t: 'range', n: 'Card size', d: 120, a: 70, z: 260, u: 'px' },
    { k: 'cardSh', t: 'pick', n: 'Card shape', d: 'soft', o: [['soft', 'Rounded'], ['sq', 'Square'], ['disc', 'Circle']] },
    { k: 'cardTxt', t: 'toggle', n: 'Names under cards', d: true },
    { k: 'cardWrap', t: 'toggle', n: 'Wrap cards instead of scrolling sideways', d: false },
  ]);

  add('lyrics', 'Words', [
    { k: 'lySz', t: 'range', n: 'Size', d: 28, a: 14, z: 90, u: 'px' },
    { k: 'lyFont', t: 'font', n: 'Font', d: '' },
    { k: 'lyW', t: 'range', n: 'Boldness', d: 700, a: 300, z: 900, s: 100, u: '' },
    { k: 'lyCol', t: 'pick', n: 'Current line', d: 'ac', o: [['fg', 'Text'], ['ac', 'Accent'], ['mix', 'Blend'], ['custom', 'My own']] },
    { k: 'lyC', t: 'colour', n: 'Line colour', d: '#ffe27a', if: ['lyCol', 'custom'] },
    { k: 'lyDim', t: 'range', n: 'Other lines', d: 40, a: 5, z: 100, u: '%' },
    { k: 'lyPop', t: 'range', n: 'Current line grows', d: 99, a: 92, z: 150, u: '%' },
    { k: 'lyCase', t: 'pick', n: 'Letters', d: 'none', o: [['none', 'As written'], ['lowercase', 'all small'], ['uppercase', 'ALL BIG']] },
  ]);
  add('lyrics', 'Page', [
    { k: 'lySide', t: 'pick', n: 'Song cover', d: 'left', o: [['left', 'Left'], ['right', 'Right'], ['off', 'Hidden']] },
    { k: 'lyArt', t: 'range', n: 'Cover size', d: 100, a: 40, z: 140, u: '%', not: ['lySide', 'off'] },
    { k: 'lyBg', t: 'pick', n: 'Behind the words', d: 'cover', o: [['cover', 'Song cover'], ['ac', 'Accent'], ['black', 'Black'], ['custom', 'My own']] },
    { k: 'lyBgC', t: 'colour', n: 'Page colour', d: '#101820', if: ['lyBg', 'custom'] },
    { k: 'lyLight', t: 'range', n: 'Cover brightness', d: 42, a: 5, z: 100, u: '%', if: ['lyBg', 'cover'] },
    { k: 'lyTime', t: 'toggle', n: 'Timing buttons', d: true },
  ]);

  add('vis', 'Style', [
    { k: 'vis', t: 'pick', n: 'Shape', d: 99, o: VIS.map(v => [v[0], v[1]]), big: 1 },
    { k: 'vCol', t: 'pick', n: 'Colour', d: 'ac', o: [['fg', 'Text'], ['ac', 'Accent'], ['mix', 'Two colours'], ['cover', 'Song cover'], ['rain', 'Rainbow']] },
    { k: 'v1', t: 'colour', n: 'First colour', d: '#ff5fa2', if: ['vCol', 'mix'] },
    { k: 'v2', t: 'colour', n: 'Second colour', d: '#5fd4ff', if: ['vCol', 'mix'] },
  ]);
  add('vis', 'Behaviour', [
    { k: 'vOn', t: 'toggle', n: 'Show on Home', d: true },
    { k: 'vSens', t: 'range', n: 'Reacts to music', d: 100, a: 20, z: 300, u: '%' },
    { k: 'vSpd', t: 'range', n: 'Speed', d: 100, a: 10, z: 400, u: '%' },
    { k: 'vDot', t: 'range', n: 'Dot size', d: 100, a: 40, z: 200, u: '%' },
    { k: 'vRes', t: 'pick', n: 'Detail', d: 'norm', o: [['low', 'Chunky'], ['norm', 'Normal'], ['high', 'Fine']] },
    { k: 'vW', t: 'range', n: 'Width', d: 86, a: 30, z: 100, u: '%' },
    { k: 'vOp', t: 'range', n: 'Strength', d: 100, a: 10, z: 100, u: '%' },
    { k: 'vFps', t: 'pick', n: 'Frame rate', d: 0, o: [[30, '30'], [60, '60'], [0, 'As fast as the screen']], h: 'Lower uses less of your PC.' },
  ]);

  add('vis', 'Disc', [
    { k: 'dSz', t: 'range', n: 'Size on Home', d: 100, a: 60, z: 200, s: 5, u: '%', if: ['vis', 99] },
    { k: 'dSpin', t: 'range', n: 'Turning speed', d: 100, a: 0, z: 500, s: 10, u: '%', zero: 'Still' },
    { k: 'dRing', t: 'range', n: 'Ring height', d: 100, a: 0, z: 200, s: 5, u: '%', zero: 'Off' },
    { k: 'dSide', t: 'range', n: 'Ring corners', d: 3, a: 1, z: 10, u: '' },
    { k: 'dPop', t: 'range', n: 'Jump on the beat', d: 100, a: 0, z: 300, s: 10, u: '%', zero: 'Off' },
    { k: 'dHole', t: 'toggle', n: 'Record hole and grooves', d: true },
  ]);

  add('motion', 'Movement', [
    { k: 'spd', t: 'range', n: 'Animation speed', d: 100, a: 25, z: 400, u: '%', h: 'Higher is snappier.' },
    { k: 'intro', t: 'toggle', n: 'Start-up animation', d: true },
    { k: 'mPulse', t: 'toggle', n: 'Logo floats', d: true },
    { k: 'mHover', t: 'toggle', n: 'Things lift under the mouse', d: true },
    { k: 'mScroll', t: 'toggle', n: 'Home sections fade in while scrolling', d: true },
    { k: 'mHeart', t: 'toggle', n: 'Burst of hearts when you like a song', d: true },
    { k: 'pgAn', t: 'pick', n: 'Changing page', d: 'rise', o: [['rise', 'Rise'], ['slide', 'Slide'], ['zoom', 'Zoom'], ['fade', 'Fade'], ['none', 'None']], serp: 1 },
    { k: 'flash', t: 'toggle', n: 'Flash on click', d: true, serp: 1 },
    { k: 'pop', t: 'toggle', n: 'Icons jump on click', d: true, serp: 1 },
  ]);

  add('sound', 'Between songs', [
    { k: 'xf', t: 'range', n: 'Crossfade', d: 10, a: 0, z: 15, u: ' s', zero: 'Off', beh: 1, h: 'One song blends into the next.' },
    { k: 'xfSkip', t: 'toggle', n: 'Also when I skip or pick a song', d: true, beh: 1, not: ['xf', 0] },
    { k: 'pf', t: 'toggle', n: 'Fade when pausing', d: false, beh: 1 },
  ]);
  add('sound', 'Loudness', [
    { k: 'boost', t: 'range', n: 'Volume boost', d: 100, a: 100, z: 300, s: 5, u: '%', beh: 1, h: 'For quiet songs. Peaks are held back so it does not crackle.' },
    { k: 'level', t: 'toggle', n: 'Even out loud and quiet songs', d: false, beh: 1 },
    { k: 'night', t: 'toggle', n: 'Night mode', d: false, beh: 1, h: 'Softer bass and no sudden loud parts.' },
  ]);
  add('sound', 'Space', [
    { k: 'rev', t: 'range', n: 'Reverb', d: 0, a: 0, z: 100, u: '%', zero: 'Off', beh: 1 },
    { k: 'revL', t: 'range', n: 'Room size', d: 25, a: 5, z: 80, u: '', beh: 1, not: ['rev', 0] },
    { k: 'widen', t: 'range', n: 'Stereo width', d: 100, a: 0, z: 200, u: '%', beh: 1, h: '0 is mono.' },
    { k: 'bal', t: 'range', n: 'Balance', d: 0, a: -100, z: 100, u: '', beh: 1 },
    { k: 'spin8', t: 'range', n: '8D audio', d: 0, a: 0, z: 100, u: '%', zero: 'Off', beh: 1, h: 'The song circles around your head. Use headphones.' },
    { k: 'pitch', t: 'toggle', n: 'Keep the pitch when changing speed', d: false, beh: 1 },
  ]);

  add('play', 'Queue', [
    { k: 'radio', t: 'toggle', n: 'Keep going with similar songs when the queue ends', d: false, beh: 1 },
    { k: 'resume', t: 'pick', n: 'When SOVRN opens', d: 'pause', o: [['off', 'Start empty'], ['pause', 'Load my last song'], ['play', 'Carry on playing']], beh: 1 },
    { k: 'sponsor', t: 'toggle', n: 'Skip the parts of YouTube videos that are not music', d: false, beh: 1, h: 'Asks sponsor.ajay.app which parts are not music. It gets part of a scrambled video ID, not the song.' },
  ]);
  add('play', 'Handy', [
    { k: 'start', t: 'pick', n: 'First page', d: 'home', o: [['home', 'Home'], ['srchbtn', 'Search'], ['pls', 'Playlists'], ['locbtn', 'Local songs']], beh: 1 },
    { k: 'after', t: 'pick', n: 'After picking a search result', d: 'stay', o: [['stay', 'Stay on results'], ['home', 'Go Home'], ['lyrics', 'Show lyrics']], beh: 1 },
    { k: 'wheel', t: 'toggle', n: 'Scroll over the player bar to change volume', d: true, beh: 1 },
    { k: 'recent', t: 'toggle', n: 'Remember my searches', d: true, beh: 1 },
    { k: 'hold', t: 'toggle', n: 'Hold the button to delete', d: true, beh: 1, h: 'Stops a playlist from going away with one wrong click.' },
    { k: 'note', t: 'toggle', n: 'Show a notification when the song changes', d: false, beh: 1 },
  ]);

  add('app', 'Window', [
    { k: 'close', t: 'pick', n: 'Closing the window', d: 'tray', o: [['tray', 'Keeps playing'], ['quit', 'Quits SOVRN']], beh: 1 },
    { k: 'remember', t: 'toggle', n: 'Remember window size', d: true, beh: 1 },
    { k: 'onTop', t: 'toggle', n: 'Keep above other windows', d: false, beh: 1 },
    { k: 'boot', t: 'toggle', n: 'Start with the computer', d: false, beh: 1 },
    { k: 'hidden', t: 'toggle', n: 'Start hidden in the tray', d: false, beh: 1 },
  ]);
  add('app', 'Updates', [
    { k: 'upd', t: 'pick', n: 'When an update is out', d: 'show', o: [['show', 'Tell me'], ['dot', 'Only a dot'], ['off', 'Nothing']], beh: 1, h: 'The dot sits on the settings button.' },
  ]);
  add('themes', 'Day and night', [
    { k: 'sched', t: 'toggle', n: 'Change theme by time of day', d: false, beh: 1 },
    { k: 'schD', t: 'theme', n: 'Day theme', d: 'Serpantinum', beh: 1, if: ['sched', true] },
    { k: 'schDH', t: 'range', n: 'Day starts', d: 8, a: 0, z: 23, u: ':00', beh: 1, if: ['sched', true] },
    { k: 'schN', t: 'theme', n: 'Night theme', d: 'Black', beh: 1, if: ['sched', true] },
    { k: 'schNH', t: 'range', n: 'Night starts', d: 20, a: 0, z: 23, u: ':00', beh: 1, if: ['sched', true] },
  ]);
  // Edited by their own editors, not by a row.
  D.push({ k: 'els', t: 'els', d: {}, hide: 1 }, { k: 'css', t: 'css', d: '', hide: 1 });

  const BY = {}; D.forEach(x => { BY[x.k] = x; });
  const DEF = () => { const o = {}; D.forEach(x => { o[x.k] = typeof x.d === 'object' ? JSON.parse(JSON.stringify(x.d)) : x.d; }); return o; };
  // The Classic design is the one SOVRN had first. These are its own defaults, where they differ.
  const CLASSIC = { skin: 'classic', round: 100, pp: 'line', vCol: 'fg', tint: 22, hSize: 27, wave: true, shape: false, sideBox: false, barR: 36, pg: 'line', pgCol: 'fg', tSize: 44, tAlign: 'center', lyCol: 'fg', lyDim: 30, lyPop: 104, vis: 4, intro: false };
  /** The value a setting has when nobody touched it, for the design in use. */
  const base = (k, skin) => skin === 'classic' && k in CLASSIC ? CLASSIC[k] : BY[k].d;
  // The values some defaults had up to 1.4.0. The style sheets are still drawn with them, so a rule is needed whenever a setting differs from these.
  const WAS = { round: 100, pp: 'line', lyPop: 100, vCol: 'fg', vFps: 60 }, SHEET = Object.assign({ zoom: 100 }, WAS);
  const drawn = (k, skin) => !(skin === 'classic' && k in CLASSIC) && k in SHEET ? SHEET[k] : base(k, skin);
  /** What has to change to move to the other design: only settings nobody touched. */
  function reskin(s, skin) { const o = { skin }; for (const k in CLASSIC) if (k !== 'skin' && same(s[k], base(k, s.skin))) o[k] = base(k, skin); return o; }
  /** Settings saved before there were two designs. Untouched ones move to the new design, the rest stays as chosen. */
  function upgrade(o) {
    if (!o || typeof o !== 'object') return o;
    if (o.skin) return o.skin === 'serp' && o.cs === undefined && o.barR === 10 ? Object.assign({}, o, { barR: BY.barR.d }) : o; // the bar's corners now follow the panels unless chosen
    const n = Object.assign({}, o); for (const k in CLASSIC) if (k !== 'skin' && same(n[k], k === 'vis' ? 0 : CLASSIC[k])) delete n[k]; if (n.schD === 'Desktop') delete n.schD; if (n.schN === 'Desktop') n.schN = 'Serpantinum'; return n;
  }
  const LOOK = D.filter(x => !x.beh && x.k !== 'zoom').map(x => x.k); // the size of everything belongs to the screen, not to a theme

  const HEX = /^#[0-9a-f]{6}$/i;
  const rgb = h => HEX.test(h || '') ? [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16)) : [255, 255, 255];
  const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const lum = c => { const f = c.map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * f[0] + .7152 * f[1] + .0722 * f[2]; };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // Only these may be set on a picked element, each with its own limits.
  const EL = {
    hide: { t: 'toggle' }, op: { a: 0, z: 100, d: 100 }, sc: { a: 20, z: 300, d: 100 }, x: { a: -600, z: 600, d: 0 }, y: { a: -600, z: 600, d: 0 }, rot: { a: -180, z: 180, d: 0 },
    fs: { a: 0, z: 120, d: 0 }, rad: { a: -1, z: 120, d: -1 }, blur: { a: 0, z: 40, d: 0 }, col: { t: 'colour' }, bg: { t: 'colour' }, bgo: { a: 0, z: 100, d: 100 },
  };
  const SEL = /^[#.\w\s>:()\[\]="-]{1,200}$/;

  /** One value made safe: anything of the wrong kind or out of range falls back to the default. */
  function clean1(d, v) {
    if (v === undefined || v === null) return typeof d.d === 'object' ? JSON.parse(JSON.stringify(d.d)) : d.d;
    switch (d.t) {
      case 'toggle': return typeof v === 'boolean' ? v : d.d;
      case 'range': { const n = Number(v); return Number.isFinite(n) ? Math.max(d.a, Math.min(d.z, n)) : d.d; }
      case 'pick': return d.o.some(o => o[0] === v) ? v : d.d;
      case 'colour': return HEX.test(v) ? v.toLowerCase() : d.d;
      case 'font': return typeof v === 'string' && /^[^"\\;{}<>()\n]{0,80}$/.test(v) ? v : d.d;
      case 'words': case 'theme': return typeof v === 'string' ? v.slice(0, d.max || 60) : d.d;
      case 'file': return typeof v === 'string' && v.length < 2000 ? v : d.d;
      case 'css': return typeof v === 'string' ? v.slice(0, 200000) : d.d;
      case 'items': {
        const ids = d.o.map(o => o[0]), out = [], seen = new Set();
        if (!Array.isArray(v)) return d.d.slice();
        v.forEach(x => { const id = String(x).replace(/^-/, ''); if (ids.includes(id) && !seen.has(id)) { seen.add(id); out.push((d.keep || []).includes(id) ? id : String(x)); } });
        ids.forEach((id, i) => { if (!seen.has(id)) out.splice(Math.min(i, out.length), 0, id); }); // parts added by a newer SOVRN
        return out;
      }
      case 'els': {
        const out = {}; if (!v || typeof v !== 'object') return out;
        Object.keys(v).slice(0, 300).forEach(sel => {
          if (!SEL.test(sel)) return; const e = {}, i = v[sel] || {};
          for (const k in EL) { const r = EL[k]; if (i[k] === undefined) continue; if (r.t === 'toggle') { if (i[k] === true) e[k] = true; } else if (r.t === 'colour') { if (HEX.test(i[k])) e[k] = i[k]; } else { const n = Number(i[k]); if (Number.isFinite(n) && n !== r.d) e[k] = Math.max(r.a, Math.min(r.z, n)); } }
          if (Object.keys(e).length) out[sel] = e;
        });
        return out;
      }
    }
    return d.d;
  }
  const clean = o => { const s = {}; o = o && typeof o === 'object' ? o : {}; D.forEach(d => { s[d.k] = clean1(d, o[d.k]); }); return s; };
  /** Only what differs from the defaults. */
  const diff = (s, keys) => { const o = {}; (keys || D.map(d => d.k)).forEach(k => { if (!same(s[k], BY[k].d)) o[k] = s[k]; }); return o; };
  const shown = (d, s) => (!d.serp || s.skin !== 'classic') && (!d.if || d.if.slice(1).includes(s[d.if[0]])) && (!d.not || !d.not.slice(1).includes(s[d.not[0]]));
  const on = L => L.filter(x => x[0] !== '-');

  /** Shared themes may come from strangers: their CSS must not load anything from the internet. */
  const safeCss = t => String(t || '').replace(/\\/g, '').replace(/@import[^;]*;?/gi, '').replace(/(url|image-set|src)\((?!\s*["']?\s*(data:image\/|#))[^)]*\)/gi, 'none').replace(/<\/?style/gi, '');
  /** What a saved theme keeps. It always names its design, so themes from before there were two can be told apart. */
  // A saved look holds only what differs from the defaults. New looks always name the defaults that changed after 1.4.0, and older looks get the values they were made with.
  const lookOf = (s, keys) => { const o = Object.assign({ skin: s.skin }, diff(s, keys || LOOK)); for (const k in WAS) o[k] = s[k]; return o; };
  const oldLook = l => l && !l.skin ? Object.assign({}, WAS, CLASSIC, l) : l ? Object.assign({}, WAS, l) : l;
  const pack = (s, name) => ({ sovrnTheme: 1, name: String(name || 'My theme').slice(0, 40), look: lookOf(s, LOOK.filter(k => k !== 'bgImg' && k !== 'bgVid')) });
  const toCode = (s, name) => 'SOVRN1.' + Buffer.from(JSON.stringify(pack(s, name)), 'utf8').toString('base64url');
  function fromCode(t) {
    t = String(t || '').trim(); let j;
    try { j = JSON.parse(t[0] === '{' ? t : Buffer.from((t.match(/^SOVRN1\.([\w-]+)$/) || [])[1] || '', 'base64url').toString('utf8')); } catch (e) { return null; }
    if (!j || j.sovrnTheme !== 1 || typeof j.look !== 'object' || !j.look) return null;
    const look = {}; LOOK.forEach(k => { if (j.look[k] !== undefined && k !== 'bgImg' && k !== 'bgVid') look[k] = clean1(BY[k], j.look[k]); });
    if (look.css) look.css = safeCss(look.css);
    return { name: String(j.name || 'Shared theme').slice(0, 40), look: oldLook(look) };
  }

  /**
   * Adds !important to every declaration. Inside a cascade layer that turns the order around: a rule in an
   * earlier layer beats every later layer and everything without a layer, whatever its selector is.
   * Keyframes and fonts stay as they are, and so does anything inside "@layer soft", which scripts may animate.
   */
  function important(t) {
    t = String(t).replace(/\/\*[^]*?\*\//g, ''); let out = '', b = '', q = '', par = 0; const st = [];
    const plain = () => st.some(x => /^@(-webkit-)?(keyframes|font-face|property)|^@layer soft/.test(x));
    const flush = end => { const d = b.trim(); if (d) out += (/^@/.test(d) || !d.includes(':') || !st.length || plain() || /!\s*important$/i.test(d)) ? d + end : d + '!important' + end; b = ''; };
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (q) { b += c; if (c === '\\') b += t[++i] || ''; else if (c === q) q = ''; continue; }
      if (c === '"' || c === "'") { q = c; b += c; } else if (c === '(') { par++; b += c; } else if (c === ')') { par = Math.max(0, par - 1); b += c; }
      else if (par) b += c;
      else if (c === '{') { st.push(b.trim()); out += b.trim() + '{'; b = ''; } else if (c === ';') flush(';') ; else if (c === '}') { flush(''); st.pop(); out += '}'; } else b += c;
    }
    flush(''); while (st.length) { out += '}'; st.pop(); } return out;
  }

  /** All settings as one stylesheet. env.cover is "r,g,b" of the current song's cover. */
  function css(s, env) {
    env = env || {}; const o = [], serp = s.skin !== 'classic', ch = k => !same(s[k], drawn(k, s.skin)), R = 'html.st ';
    const p = (sel, body) => o.push(sel.split(',').map(x => R + x.trim()).join(',') + '{' + body.replace(/;/g, '!important;').replace(/([^;])$/, '$1!important') + '}');
    const v = {};
    if (s.acMode === 'custom') v['--ac'] = rgb(s.ac).join(','); else if (s.acMode === 'cover' && env.cover) v['--ac'] = env.cover;
    if (s.sfMode === 'custom') v['--sf'] = rgb(s.sf).join(',');
    if (ch('fg')) v['--fg'] = rgb(s.fg).join(',');
    // a dark accent would make headings hard to read on a dark page
    let hc = v['--ac'] ? v['--ac'].split(',').map(Number) : null; if (hc && lum(rgb(s.fg)) > .2) for (let i = 0; i < 20 && lum(hc) < .34; i++) hc = hc.map(x => Math.round(x + (255 - x) * .12)); const head = hc ? hc.join(',') : 'var(--ac)';
    if (s.ttMode !== 'auto') { const m = { ac: [head, head], fg: ['var(--fg,255,255,255)', 'var(--fg,255,255,255)'], custom: [rgb(s.tt1).join(','), rgb(s.tt2).join(',')] }[s.ttMode]; v['--tc1'] = m[0]; v['--tc2'] = m[1]; }
    if (serp) { // the design has more colour roles: text on the accent, and three steps of raised surfaces
      if (v['--ac']) v['--on'] = lum(v['--ac'].split(',').map(Number)) > .24 ? 'color-mix(in srgb,rgb(var(--ac)) 12%,#07090b)' : '#fff';
      if (v['--sf'] || v['--fg']) { const m = n => 'color-mix(in srgb,rgb(var(--sf)),rgb(var(--fg)) ' + n + '%)'; Object.assign(v, { '--s0': m(8.5), '--s1': m(13), '--s2': m(18.5), '--sub': m(80), '--sub2': m(56) }); }
      if (ch('round')) v['--rk'] = s.round / 100; if (ch('cs')) v['--cs'] = s.cs;
      const r = { rPan: '--Rp', rBtn: '--Rb', rArt: '--Rc', rMen: '--Rm' }; for (const q in r) if (s[q] >= 0) v[r[q]] = s[q] + 'px'; if (s.rBtn < 0 && ['bevel', 'scoop', 'notch'].includes(s.cs)) v['--Rb'] = 'min(var(--R),' + { bevel: 9, scoop: 7, notch: 5 }[s.cs] + 'px)'; /* small buttons would become stars */ if (ch('rSw')) v['--Rw'] = s.rSw + 'px';
      if (ch('pOp')) v['--po'] = s.pOp + '%'; if (s.bOp >= 0) v['--bo'] = s.bOp + '%'; if (ch('amb')) v['--amb'] = s.amb / 100;
      if (ch('shineV')) v['--st1'] = +(900 / s.shineV).toFixed(2) + 's'; if (ch('shineW')) v['--ew1'] = s.shineW + 'px';
      if (ch('loadV')) v['--lk'] = +(100 / s.loadV).toFixed(3); if (ch('loadSz')) v['--lz'] = s.loadSz / 100;
      if (s.font) v['--ff'] = '"' + s.font + '",system-ui,sans-serif';
    }
    if (ch('dSz')) v['--dk'] = s.dSz / 100; if (ch('dSpin') && s.dSpin) v['--dt'] = +(2500 / s.dSpin).toFixed(2) + 's'; if (!s.dHole) v['--dh'] = 'none'; if (ch('flH') && s.flH > 100) v['--fh'] = Math.round(14 + s.flH * .12) + 'px';
    const vk = Object.keys(v); if (vk.length) o.push('html.st{' + vk.map(k => k + ':' + v[k] + '!important').join(';') + '}');
    if (ch('zoom')) o.push('html.st{zoom:' + s.zoom / 100 + '!important}');
    if (serp && s.bg === 'glass') { if (s.wOp) o.push('html.st{--wo:' + s.wOp / 100 + '!important}'); if (s.tint) o.push('html.st{--wt:' + s.tint + '%!important}'); }
    else if (ch('tint') || s.bg !== 'glass') p('body', 'background:rgba(var(--ac),' + s.tint / 100 + ')');
    if (ch('blur')) p('#left,#eqp,#ctx,.pl2-dl,#st,#stq', 'backdrop-filter:blur(' + s.blur + 'px) saturate(1.5);-webkit-backdrop-filter:blur(' + s.blur + 'px) saturate(1.5)');
    if (ch('fg')) {
      p('body', 'color:rgb(var(--fg))');
      o.push('html.st :is(#lv,#vid,#stshow){--fg:255,255,255;color:#fff!important}'); // these keep their dark pages
      p('#addmenu', 'background:rgba(var(--sf,30,30,40),.95)'); p('#sb svg path,.yr-sb svg path', 'stroke:currentColor');
      if (lum(rgb(s.fg)) < .2) { p('#sblogo,.brandmark', 'filter:brightness(0) opacity(.8)'); p('#homepg h1,.pl2-t,.pl2-n,.pd-meta,#ni', 'text-shadow:none'); }
    }

    // background
    if (['solid', 'grad', 'cover', 'image', 'video'].includes(s.bg)) {
      if (ch('bgOp')) p('#stbg', 'opacity:' + s.bgOp / 100);
      if (s.bg === 'solid') p('#stbg .b1', 'background:' + s.bgCol);
      if (s.bg === 'grad') p('#stbg .b1', 'background:linear-gradient(' + s.gAng + 'deg,' + s.g1 + ',' + s.g2 + ',' + s.g3 + (s.gFlow ? ',' + s.g1 : '') + ');' + (s.gFlow ? 'background-size:300% 300%;animation:stflow 40s ease-in-out infinite alternate' : 'inset:0'));
      const b = s.bg === 'cover' ? s.cvBlur : s.bgBlur;
      if (['cover', 'image', 'video'].includes(s.bg)) {
        p('#stbg .b1', 'inset:-' + Math.round(b * 1.5) + 'px;filter:blur(' + b + 'px) saturate(' + s.bgSat / 100 + ')');
        p('#stbg .bd', 'opacity:' + s.bgDim / 100);
        if (s.bg === 'image') p('#stbg .b1', s.bgFit === 'tile' ? 'background-size:auto;background-repeat:repeat' : 'background-size:' + s.bgFit + ';background-repeat:no-repeat');
        if (s.bgMove && s.bg !== 'video') p('#stbg .b1', 'animation:stdrift 60s ease-in-out infinite alternate');
      }
    }
    if (s.grain) p('#stbg .bn', 'display:block;opacity:' + s.grain / 250);
    if (s.vig) p('#stbg .bv', 'display:block;opacity:' + s.vig / 100);

    // text
    const f = n => '"' + n + '",' + 'system-ui,sans-serif';
    if (s.font) p('body,body button,body input,body textarea,body select', 'font-family:' + f(s.font));
    if (s.hFont) p('#homepg h2,.pl2-t,.pd-name,#st .sth', 'font-family:' + f(s.hFont) + ';font-variation-settings:normal');
    if (s.tFont) p('#homepg h1', 'font-family:' + f(s.tFont) + ';font-style:normal');
    if (ch('hSize')) p('#homepg h2', 'font-size:' + s.hSize + 'px');
    if (ch('track')) p('body', 'letter-spacing:' + s.track + 'px');
    if (ch('wave')) p('#homepg h2 .wl', s.wave ? 'animation:sovwave 2.6s ease-in-out infinite;animation-delay:calc(var(--i)*-.13s)' : 'animation:none');
    if (s.lower !== 'none') p('body', 'text-transform:' + s.lower);

    // sizes the player bar and the side buttons take away from the pages
    const top = s.barPos === 'top', k = s.sideSz / 100;
    if (serp) {
      const G = s.gap, sw = Math.round(s.sideLab ? 168 * Math.max(1, k * .8 + .2) : 56 * k), bar = s.barAuto ? G : s.barH + (s.barDock ? G : 2 * G), T = top ? bar : G, B = top ? G : bar, row = s.side === 'top';
      if (top || s.barDock || s.barAuto || ['barH', 'side', 'sideSz', 'sideLab', 'sideAuto', 'gap'].some(ch)) {
        const w = s.sideAuto ? G : sw + 2 * G;
        o.push('html.st{' + Object.entries({ '--g': G, '--sw': sw, '--bh': s.barH, '--st': T, '--sb': B, '--pl': s.side === 'left' ? w : G, '--pr': s.side === 'right' ? w : G, '--pt': T + (row && !s.sideAuto ? Math.round(52 * k) + G : 0), '--pb': B }).map(([a, b]) => a + ':' + b + 'px!important').join(';') + '}');
      }
      if (s.side === 'right') p('#side,#gear', 'left:auto;right:' + G + 'px');
      if (row) { p('#side', 'left:' + G + 'px;right:' + G + 'px;width:auto;bottom:auto;height:' + Math.round(52 * k) + 'px;flex-direction:row;padding:0 60px'); p('#gear', 'left:auto;right:' + G + 'px;bottom:auto;top:' + (T + Math.round(26 * k) - 18) + 'px'); p('#sblogo', 'margin:0 10px 0 0'); }
      if (s.sideV !== 'top' || row) p('#side', 'justify-content:' + (row || s.sideV === 'mid' ? 'center' : 'flex-end') + (s.sideV === 'bot' && !row ? ';padding-bottom:56px' : ''));
      if (top) p('#eqp', 'bottom:auto;top:' + (B + bar) + 'px');
      if (s.sideLab && !row) p('#gear', s.side === 'right' ? 'left:auto;right:' + (G + sw - 47) + 'px' : 'left:' + (G + 9) + 'px');
      if (s.sideAuto) p('#gear', 'opacity:0'), o.push('html.st.stside #gear{opacity:1!important}');
    } else {
      const BH = s.barAuto ? 24 : s.barH + (s.barDock ? 14 : 30);
      const sideW = s.sideAuto ? 24 : s.side === 'top' ? 24 : Math.round((s.sideLab ? 170 : 90) * (s.sideLab ? Math.max(1, k * .8 + .2) : k * .6 + .4));
      const headH = s.side === 'top' && !s.sideAuto ? Math.round(52 * k) + 14 : 0;
      if (top || s.barDock || s.barAuto || ch('barH') || ch('side') || ch('sideSz') || s.sideLab || s.sideAuto) {
        const L = s.side === 'right' ? 24 : sideW, Rr = s.side === 'right' ? sideW : 24, T = headH + (top ? BH : 0), B = top ? 24 : BH;
        p('#homepg', 'left:' + L + 'px;right:' + Rr + 'px;top:' + (T ? T + 14 : 64) + 'px;bottom:' + B + 'px');
        p('#win', 'padding:' + (28 + T) + 'px ' + (s.side === 'right' ? Math.max(24, sideW - 26) : 32) + 'px ' + (top ? 28 : B) + 'px ' + (s.side === 'right' ? 32 : Math.max(24, sideW - 26)) + 'px');
        if (s.side === 'top') p('#gear', 'left:auto;right:16px;bottom:auto;top:' + (14 + (top ? BH : 0)) + 'px'); else p('#gear', (s.side === 'right' ? 'left:auto;right:14px' : 'left:14px') + ';bottom:' + (top ? 14 : B - 4) + 'px');
        p('#eqp', top ? 'bottom:auto;top:' + (BH + 4) + 'px' : 'bottom:' + (B - 8) + 'px');
        p('#xtoast,#ctxt', 'bottom:' + (top ? 30 : B + 6) + 'px');
      }
      if (s.side !== 'left' || s.sideV !== 'top' || top || headH) {
        const t0 = 28 + (top ? BH : 0), b0 = top ? 60 : BH + 40;
        const y = s.sideV === 'mid' ? 'top:calc(50% + ' + Math.round((t0 - b0) / 2) + 'px);translate:0 -50%' : s.sideV === 'bot' ? 'top:auto;bottom:' + b0 + 'px' : 'top:' + t0 + 'px';
        if (s.side === 'top') p('#side', 'left:50%;top:' + (12 + (top ? BH : 0)) + 'px;translate:-50% 0;flex-direction:row;width:auto;align-items:center');
        else p('#side', (s.side === 'right' ? 'left:auto;right:14px;' : '') + y);
      }
    }
    if (!serp && s.side === 'right') p('#side button.act::before', 'left:auto;right:-9px');
    if (!serp && s.side === 'top') { p('#side button.act::before', 'left:50%;top:auto;bottom:-8px;width:18px;height:4px;margin:0 0 0 -9px'); p('#sblogo', 'margin:0 10px 0 0'); }
    if (ch('sideSz')) { const b = Math.round(36 * k); p('#side', (serp || s.sideLab || s.side === 'top' ? '' : 'width:' + Math.round(44 * k) + 'px;') + '--sk:' + k); p('#side button', 'width:' + b + 'px;height:' + b + 'px'); p('#side svg', 'width:' + Math.round(20 * k) + 'px;height:' + Math.round(20 * k) + 'px'); p('#sblogo', 'width:' + Math.round(32 * k) + 'px;height:' + Math.round(38 * k) + 'px'); }
    if (ch('sideGap')) p('#side', 'gap:' + s.sideGap + 'px');
    if (s.sideLab) { if (s.side !== 'top') p('#side', (serp ? '' : 'width:auto;') + 'align-items:stretch'); p('#side button', 'width:auto;justify-content:flex-start;gap:' + (serp ? 17 : 10) + 'px;padding:' + (serp ? '0 4px 0 10.5px' : '0 14px 0 10px') + ';border-radius:99px;font-size:' + Math.round(13 * k) + 'px;font-weight:600'); if (serp && s.side !== 'top') p('#side', 'padding-left:9px;padding-right:9px'); p('#side button::after', 'content:attr(data-name);white-space:nowrap'); }
    if (serp && !s.sideBox) p('#side', 'background:none'); else if (!serp && s.sideBox) p('#side', 'background:linear-gradient(180deg,rgba(var(--ac),.30),rgba(var(--ac),.42));border:1px solid rgba(255,255,255,.22);box-shadow:0 10px 30px rgba(0,0,0,.28);backdrop-filter:blur(26px);padding:12px 6px;border-radius:26px');
    if (s.sideAuto) { const off = s.side === 'right' ? '90px 0' : s.side === 'top' ? (serp ? '0' : '-50%') + ' -90px' : (serp ? -(s.sideLab ? 240 : 110) : -110) + 'px 0'; p('#side', 'transition:translate .35s,opacity .35s;opacity:0;translate:' + off); o.push('html.st.stside #side{opacity:1!important;translate:' + (serp ? '0 0' : s.side === 'top' ? '-50% 0' : s.sideV === 'mid' ? '0 -50%' : '0 0') + '!important}'); }
    if (!s.logo) p('#sblogo', 'display:none');
    s.sideIt.forEach((x, i) => { const id = x.replace(/^-/, ''); if (x[0] === '-') p('#side #' + id, 'display:none'); else if (ch('sideIt')) p('#side #' + id, 'order:' + (i + 1)); });
    if (!serp && ch('round')) {
      const q = s.round / 100;
      [['.row,#res .row', 18], ['.row img', 12], ['.hc .cv', 22], ['.pl2-tile', 18], ['.pl2-cv', 14], ['.pd-cv', 22], ['.pd-r', 14], ['.pd-r img,.pd-ph', 10], ['.pd-list', 20], ['#ctx,#eqp', 21], ['#ctx .ci', 12], ['.pl2-dl,#st', 26], ['#stq', 26], ['#lvart', 14], ['#hl', 12]].forEach(([a, b]) => p(a, 'border-radius:' + Math.round(b * q) + 'px'));
      if (q < 1) p('#q,#sb,.pl2-b,.pd-play,.pd-pill,.pd-back,.pl2-in,.chip,.xc,#ovs span,#eqpr button,#side button,.pd-ic,.pl2-pb', 'border-radius:' + Math.round(24 * q) + 'px');
    }
    if (s.dens === 'tight') { p('.row,#res .row', 'padding:4px 12px;margin:2px 8px'); p('.row img', 'width:36px;height:36px'); p('.pd-r', 'padding:3px 12px'); p('.pd-r img,.pd-ph', 'width:32px;height:32px'); }
    if (s.dens === 'wide') { p('.row,#res .row', 'padding:15px 18px;margin:7px 8px'); p('.row img', 'width:64px;height:64px'); p('.pd-r', 'padding:14px 16px'); p('.pd-r img,.pd-ph', 'width:58px;height:58px'); }
    if (s.wide) { p('#homepg>*', 'max-width:' + s.wide + 'px;margin-left:auto;margin-right:auto'); p('#res>*,#top', 'max-width:' + s.wide + 'px;margin-left:auto;margin-right:auto'); p('#top', 'width:100%'); }
    if (s.scroll === 'none') p('::-webkit-scrollbar', 'width:0;height:0');
    if (s.scroll === 'wide') p('::-webkit-scrollbar', 'width:14px');
    if (ch('tile')) p('.pl2-grid:not(.yr-grid)', 'grid-template-columns:repeat(auto-fill,minmax(' + s.tile + 'px,1fr))');
    if (s.tileList) { p('.pl2-grid:not(.yr-grid)', 'grid-template-columns:1fr;gap:4px'); p('.pl2-grid:not(.yr-grid) .pl2-tile', 'display:grid;grid-template-columns:56px 1fr auto;align-items:center;gap:14px;padding:6px 12px'); p('.pl2-grid:not(.yr-grid) .pl2-cv', 'width:56px;border-radius:10px'); p('.pl2-grid:not(.yr-grid) .pl2-n', 'margin:0'); p('.pl2-grid:not(.yr-grid) .pl2-pb', 'inset:0;margin:auto;width:32px;height:32px'); }

    // player bar
    if (s.barDock) p('#left', 'left:0;right:0;' + (top ? 'top:0;bottom:auto' : 'bottom:0') + ';border-radius:0;border-width:' + (top ? '0 0 1px' : '1px 0 0'));
    else {
      if (top) p('#left', 'top:14px;bottom:auto');
      if (ch('barW')) p('#left', 'left:' + (100 - s.barW) / 2 + '%;right:' + (100 - s.barW) / 2 + '%');
      if (ch('barR') && s.barR >= 0) p('#left,#left::before', 'border-radius:' + s.barR + 'px');
    }
    if (ch('barH')) p('#left', 'height:' + s.barH + 'px');
    if (s.barLook === 'solid') p('#left', 'background:rgba(var(--sf,14,14,22),' + s.barOp / 100 + ')');
    if (s.barLook === 'line') p('#left', 'background:none;backdrop-filter:none;box-shadow:none;border:2px solid rgba(var(--ac),.9)');
    if (s.barLook === 'clear') p('#left', 'background:none;backdrop-filter:none;box-shadow:none;border-color:transparent');
    if (s.barLook === 'cover') { p('#left', 'background:rgb(var(--sf,14,14,22))'); p('#left::after', 'content:"";position:absolute;inset:-40px;z-index:-1;background:var(--stcover,none) center/cover;filter:blur(26px) saturate(1.5) brightness(.6);opacity:' + s.barOp / 100); }
    if (!s.barShine || s.barLook !== 'glass') p('#left::before,#spring', 'display:none');
    if (s.barAuto) { p('#left', 'transition:translate .35s;translate:0 ' + (top ? '-' : '') + (s.barH + 40) + 'px'); o.push('html.st.stbar #left,html.st #left:hover{translate:0 0!important}'); }
    const A = s.art === 'off' ? 0 : s.artSz;
    if (ch('artSz') || s.art === 'off') { p('#left', 'grid-template-columns:' + A + 'px minmax(0,1fr) ' + (serp ? 'minmax(190px,340px) minmax(0,1fr)' : '360px minmax(0,1fr) ' + (s.art === 'off' ? 12 : 64) + 'px')); p('#art', s.art === 'off' ? 'display:none' : 'width:' + A + 'px;height:' + A + 'px'); }
    if (s.art === 'sq') p('#art,#lvart', 'border-radius:0');
    if (s.art === 'disc' || s.art === 'vinyl') p('#art,#lvart', 'border-radius:50%');
    if (s.art === 'vinyl') p('#art::after,#lvart::after', 'content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,rgb(var(--sf,14,14,22)) 0 6%,rgba(255,255,255,.35) 6.5% 7.5%,transparent 8% 34%,rgba(8,8,10,.55) 34.5% 36%,transparent 0),repeating-radial-gradient(circle,rgba(0,0,0,0) 0 1.5px,rgba(0,0,0,.28) 2px 2.6px);-webkit-mask:none');
    if (s.artSpin && (s.art === 'disc' || s.art === 'vinyl')) { p('#art,#lv.on #lvart', 'animation:stspin 9s linear infinite'); o.push('html.st.stpaused #art,html.st.stpaused #lv.on #lvart{animation-play-state:paused!important}'); }
    else if (!s.artGlow) p('#art', 'animation:none;box-shadow:none');
    s.ctl.forEach((x, i) => { const id = x.replace(/^-/, ''); if (x[0] === '-') p('#ctl button#' + id, 'display:none'); else if (ch('ctl')) p('#ctl button#' + id, 'order:' + (i + 1)); });
    s.icons.forEach((x, i) => { const id = x.replace(/^-/, ''); if (x[0] === '-') p('#ni #' + id, 'display:none'); else if (ch('icons')) p('#ni #' + id, 'order:' + (i + 1)); });
    if (ch('ctlSz')) p('#ctl', 'scale:' + s.ctlSz / 100);
    if (s.pp === 'fill') p('#ctl #pp svg *', 'fill:currentColor');
    if (s.pp === 'ac' || s.pp === 'fg') { p('#ctl button#pp', 'background:' + (s.pp === 'ac' ? 'rgb(var(--ac))' : 'rgb(var(--fg,255,255,255))') + ';border-radius:50%;opacity:1;' + (s.pp === 'fg' ? 'color:rgb(var(--sf,14,14,22))' : 'box-shadow:0 4px 18px rgba(var(--ac),.6)')); p('#ctl #pp svg', 'width:19px;height:19px'); p('#ctl #pp svg *', 'fill:currentColor'); }
    if (!s.showArtist) { p('#ni #a', 'display:none'); p('#ni #t', 'transform:none'); }
    if (!s.showEq) p('#eqbtn', 'display:none');
    if (!s.showQ) p('#qbtn', 'display:none');
    if (!s.showVol) p('#vol>:not(#eqbtn):not(#qbtn)', 'display:none');
    if (ch('volW')) p('#left #vol', 'width:' + (s.volW + 32) + 'px');
    if (!s.showTime) p('#cur,#dur', 'display:none');
    const pc = ch('pgCol') && { fg: 'rgb(var(--fg,255,255,255))', ac: 'rgb(var(--ac))', mix: 'linear-gradient(90deg,rgb(var(--ac)),rgb(var(--fg,255,255,255)))', rain: 'linear-gradient(90deg,#ff5f6d,#ffc371,#7ee8a2,#5fb8ff,#c58bff)', custom: s.pgC }[s.pgCol];
    if (pc) p('#fill', 'background:' + pc + (s.pgCol === 'custom' ? ';box-shadow:0 0 10px ' + s.pgC + '99' : s.pgCol === 'ac' ? ';box-shadow:0 0 10px rgba(var(--ac),.7)' : ''));
    if (ch('pgH') && s.pg !== 'wave' && s.pg !== 'flow') { p('#bar', 'height:' + s.pgH + 'px;border-radius:' + s.pgH + 'px'); p('#fill', 'border-radius:' + s.pgH + 'px'); }
    if (s.pg === 'wave') {
      const h = Math.max(10, s.pgH * 2 + 4), w = 26, m = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><path d="M-13 ' + h / 2 + 'q6.500 -' + (h - s.pgH * .6) + ' 13 0t13 0t13 0t13 0" fill="none" stroke="#000" stroke-width="' + Math.max(2, s.pgH * .55) + '"/></svg>') + '")';
      p('#bar', 'height:' + h + 'px;background:linear-gradient(rgba(255,255,255,.25),rgba(255,255,255,.25)) center/100% 2px no-repeat;box-shadow:none;filter:none');
      p('#fill', 'border-radius:0;box-shadow:none;-webkit-mask:' + m + ' 0 50%/' + w + 'px ' + h + 'px repeat-x;animation:stwave 1.1s linear infinite');
      o.push('html.st.stpaused #fill{animation-play-state:paused!important}');
    }
    if (s.pg === 'dash') p('#bar', '-webkit-mask:repeating-linear-gradient(90deg,#000 0 7px,transparent 7px 10px);border-radius:0;box-shadow:none');
    if (s.pg === 'dot') p('#bar', '-webkit-mask:radial-gradient(circle,#000 46%,transparent 50%) 0 50%/' + (s.pgH + 5) + 'px ' + (s.pgH + 2) + 'px repeat-x;height:' + (s.pgH + 2) + 'px;border-radius:0;box-shadow:none');
    if (s.pg === 'edge') { p('#sk', 'position:static;justify-content:center;gap:4px'); p('#sk #bar', 'position:absolute;left:0;right:0;' + (top ? 'bottom:0' : 'top:0') + ';height:' + s.pgH + 'px;border-radius:0;z-index:3'); p('#sk #cur::after', 'content:" /";opacity:.6'); }
    if (s.pgKnob && !['wave', 'dash', 'dot', 'flow'].includes(s.pg)) { p('#fill', 'position:relative'); p('#fill::after', 'content:"";position:absolute;right:-' + (s.pgH / 2 + 4) + 'px;top:50%;width:' + (s.pgH + 8) + 'px;height:' + (s.pgH + 8) + 'px;margin-top:-' + (s.pgH + 8) / 2 + 'px;border-radius:50%;background:rgb(var(--fg,255,255,255));box-shadow:0 1px 6px rgba(0,0,0,.5)'); }

    // home
    if (s.hTitle === 'none') p('#homepg h1', 'display:none');
    if (ch('tSize')) p('#homepg h1', 'font-size:' + s.tSize + 'px');
    if (ch('tAlign')) p('#homepg h1', 'text-align:' + s.tAlign);
    s.homeIt.forEach(x => { if (x[0] === '-') p('#homepg #' + x.slice(1) + ',#homepg h2:has(+ #' + x.slice(1) + ')', 'display:none'); });
    if (ch('card')) { p('#homepg .hc', 'flex-basis:' + s.card + 'px;width:' + s.card + 'px;max-width:' + s.card + 'px'); p('#homepg .hc .cv', 'width:' + s.card + 'px;height:' + s.card + 'px'); p('#homepg .hc .nm,#homepg .hc .sb', 'max-width:' + s.card + 'px'); }
    if (s.cardSh !== 'soft') p('#homepg .hc .cv,.pl2-grid:not(.yr-grid) .pl2-cv', 'border-radius:' + (s.cardSh === 'sq' ? 0 : '50%'));
    if (!s.cardTxt) p('#homepg .hc .nm,#homepg .hc .sb', 'display:none');
    if (s.cardWrap) p('#homepg .hrow', 'flex-wrap:wrap');
    if (!s.vOn) p('#homepg #hv,#homepg #sphero', 'display:none');
    if (ch('vW')) p('#homepg #hv', 'width:' + s.vW + '%');
    if (ch('vOp')) p('#homepg #hv', 'filter:opacity(' + s.vOp / 100 + ')');

    // lyrics
    if (ch('lySz')) p('#lv #lin>div', 'font-size:' + s.lySz + 'px');
    if (s.lyFont) p('#lv #lin>div', 'font-family:' + f(s.lyFont));
    if (ch('lyW')) p('#lv #lin>div', 'font-weight:' + s.lyW);
    if (ch('lyDim')) p('#lv .ln:not(.on)', 'opacity:' + s.lyDim / 100);
    if (ch('lyPop')) p('#lv .ln.on', 'transform:scale(' + s.lyPop / 100 + ')');
    if (s.lyCase !== 'none') p('#lv #lin>div', 'text-transform:' + s.lyCase);
    if (ch('lyCol') && (s.lyCol === 'ac' || s.lyCol === 'fg')) p('#lv .ln.on', 'color:' + (s.lyCol === 'ac' ? 'rgb(var(--ac))' : '#fff')); if (s.lyCol === 'custom') p('#lv .ln.on', 'color:' + s.lyC);
    if (s.lyCol === 'mix') p('#lv .ln.on', 'background:linear-gradient(90deg,rgb(var(--ac)),#fff);-webkit-background-clip:text;color:transparent');
    if (s.lySide === 'right') { p('#lv', 'flex-direction:row-reverse'); p('#lv #lvr', 'padding:0 10px 0 56px'); }
    if (s.lySide === 'off') { p('#lv #lvl', 'display:none'); p('#lv #lvr', 'padding:0 9vw'); }
    if (ch('lyArt')) p('#lv #lvart', 'width:min(' + 4 * s.lyArt + 'px,' + .32 * s.lyArt + 'vw)');
    if (s.lyBg !== 'cover') { p('#lv #lvbg', 'display:none'); p('#lv', 'background:' + { ac: 'linear-gradient(150deg,rgba(var(--ac),.85),#07070c 80%),#07070c', black: '#000', custom: s.lyBgC }[s.lyBg]); }
    else if (ch('lyLight')) p('#lv #lvbg', 'filter:blur(80px) saturate(1.7) brightness(' + s.lyLight / 100 + ')');
    if (!s.lyTime) p('#lyoff', 'display:none');

    // motion
    if (!s.mPulse) p('#sblogo', 'animation:none');
    if (!s.mHover) p('.row:hover,.hc:hover,#homepg .hc:hover,.hc:hover .cv,.pl2-tile:hover,.pd-cv:hover,#art:hover,#side button:hover,.row:hover img', 'transform:none');
    if (!s.mScroll) p('#homepg .rv', 'opacity:1;transform:none;filter:none;transition:none');

    if (!s.dSpin) p('.spdisc .in,.spdisc #lvart', 'animation:none');

    // shapes of the Serpantinum design
    if (serp) {
      const PAN = '#side,#left,#sphero,#homepg .hs,.pl2-tile:not(:focus-visible),.pd-list,.sts section,#st,#eqp,#stq,#ctx,.pl2-dl,#stk .bx';
      if (s.edge) p(PAN, 'outline:' + s.edge + 'px solid ' + { soft: 'rgba(var(--fg),.16)', ac: 'rgba(var(--ac),.75)', fg: 'rgba(var(--fg),.7)' }[s.edgeCol] + ';outline-offset:-' + s.edge + 'px');
      if (s.shade) p(PAN, 'box-shadow:0 ' + Math.round(2 + s.shade * .1) + 'px ' + Math.round(6 + s.shade * .34) + 'px rgba(0,0,0,' + +(.15 + s.shade * .005).toFixed(2) + ')');
      if (ch('icW')) p('#side svg,#gear svg,#ni button svg,#vol button svg,.pd-ic svg,.pl2-b svg', 'stroke-width:' + s.icW);
      if (!s.shTurn) p('#side button.act .nsh', 'animation:none');
      if (s.load !== 'morph') {
        const w = '.pl2-spin,.spl,.spwait::before,#vstat.spb::before', b = { eq: 'animation:speq calc(1.1s*var(--lk,1)) ease-in-out infinite', ring: 'animation:spturn calc(.9s*var(--lk,1)) linear infinite;clip-path:none;border-radius:50%;background:conic-gradient(transparent 8%,var(--acc));-webkit-mask:radial-gradient(closest-side,transparent 74%,#000 77%)' }[s.load];
        p(w, b); o.push('html.st.spload :is(#pp,#lvpp)::after{' + b.replace(/;/g, '!important;') + '!important}');
      }
    }

    // picked elements: #_ three times makes these stronger than any rule in the app
    for (const sel in s.els) {
      const e = s.els[sel], b = [];
      if (e.hide) b.push('display:none'); if (e.op !== undefined) b.push('opacity:' + e.op / 100); if (e.sc !== undefined) b.push('scale:' + e.sc / 100);
      if (e.x || e.y) b.push('translate:' + (e.x || 0) + 'px ' + (e.y || 0) + 'px'); if (e.rot) b.push('rotate:' + e.rot + 'deg');
      if (e.fs) b.push('font-size:' + e.fs + 'px'); if (e.rad !== undefined && e.rad >= 0) b.push('border-radius:' + e.rad + 'px'); if (e.blur) b.push('filter:blur(' + e.blur + 'px)');
      if (e.col) b.push('color:' + e.col); if (e.bg || e.bgo !== undefined) b.push('background:rgba(' + (e.bg ? rgb(e.bg).join(',') : 'var(--ac)') + ',' + (e.bgo === undefined ? 1 : e.bgo / 100) + ')');
      if (b.length) o.push('html.st :is(' + sel + ',#_#_#_){' + b.map(x => x + '!important').join(';') + '}');
    }
    // Two layers: the user's own CSS beats the settings, and both beat the design (see important()).
    return (o.length || s.css ? '@layer calm,own,studio,serp,soft;\n' : '') + (o.length ? '@layer studio{\n' + o.join('\n') + '\n}' : '') + (s.css ? '\n@layer own{\n' + important(s.css) + '\n}' : '');
  }

  // Ready-made themes: only the look settings they change.
  const T = (name, look, note) => ({ name, look, note });
  const own = (ac, sf, fg) => Object.assign({ acMode: 'custom', ac, sfMode: 'custom', sf, ttMode: 'ac' }, fg ? { fg } : {});
  const PRESETS = [
    T('Serpantinum', { skin: 'serp' }, 'Follows your desktop'),
    T('Classic', Object.assign({}, CLASSIC, { vis: 4 }), 'The first SOVRN'),
    T('Black', Object.assign(own('#c9ccd6', '#000000'), { bg: 'solid', bgCol: '#000000', tint: 0, ttMode: 'fg', barLook: 'line', artGlow: false })),
    T('Cover glow', { acMode: 'cover', bg: 'cover', cvBlur: 80, bgDim: 45, bgSat: 160, ttMode: 'ac', vCol: 'cover', bgBeat: true, pgCol: 'ac' }, 'Recolours for every song'),
    T('Christmas', Object.assign(own('#d8434e', '#0c2018'), { bg: 'grad', g1: '#0b2a1e', g2: '#143b2b', g3: '#3a1016', gAng: 160, fx: 'snow', fxN: 120, ttMode: 'custom', tt1: '#ff6b6b', tt2: '#7be495', vCol: 'mix', v1: '#ff5a5a', v2: '#5fe08f', pgCol: 'custom', pgC: '#ffd76a' }), 'Snow and lights'),
    T('Catppuccin', Object.assign(own('#cba6f7', '#181825', '#cdd6f4'), { bg: 'solid', bgCol: '#1e1e2e', tint: 0, ttMode: 'custom', tt1: '#f5c2e7', tt2: '#89dceb', pgCol: 'ac' })),
    T('Nord', Object.assign(own('#88c0d0', '#2e3440', '#eceff4'), { bg: 'solid', bgCol: '#2e3440', tint: 0, ttMode: 'custom', tt1: '#88c0d0', tt2: '#a3be8c', round: 60, barR: 18 })),
    T('Gruvbox', Object.assign(own('#fabd2f', '#1d2021', '#ebdbb2'), { bg: 'solid', bgCol: '#282828', tint: 0, ttMode: 'custom', tt1: '#fb4934', tt2: '#b8bb26', round: 45, barR: 12, grain: 25 })),
    T('Dracula', Object.assign(own('#bd93f9', '#21222c', '#f8f8f2'), { bg: 'solid', bgCol: '#282a36', tint: 0, ttMode: 'custom', tt1: '#ff79c6', tt2: '#8be9fd', pgCol: 'custom', pgC: '#50fa7b' })),
    T('Rosé Pine', Object.assign(own('#ebbcba', '#1f1d2e', '#e0def4'), { bg: 'solid', bgCol: '#191724', tint: 0, ttMode: 'custom', tt1: '#ebbcba', tt2: '#9ccfd8' })),
    T('Tokyo Night', Object.assign(own('#7aa2f7', '#16161e', '#c0caf5'), { bg: 'grad', g1: '#1a1b26', g2: '#1f2335', g3: '#24283b', tint: 0, ttMode: 'custom', tt1: '#bb9af7', tt2: '#7dcfff' })),
    T('Synthwave', Object.assign(own('#ff2e97', '#170b2b'), { bg: 'grad', g1: '#12042b', g2: '#4b0f5c', g3: '#ff5d6c', gAng: 180, tint: 0, ttMode: 'custom', tt1: '#ff4fa8', tt2: '#36e2ff', vCol: 'mix', v1: '#ff2e97', v2: '#29d9ff', vis: 2, pg: 'dash', pgCol: 'rain', pgH: 8, vig: 35 })),
    T('Fireflies', Object.assign(own('#9bbf6a', '#101a12'), { bg: 'grad', g1: '#0b1a12', g2: '#16301f', g3: '#28402a', gAng: 200, tint: 0, fx: 'fire', fxN: 60, ttMode: 'custom', tt1: '#e6d36a', tt2: '#9bd18b', vCol: 'mix', v1: '#e6d36a', v2: '#8fd19a' })),
    T('Sakura', Object.assign(own('#f3a5bd', '#3a2130'), { bg: 'grad', g1: '#4a2a40', g2: '#7a4460', g3: '#c77f95', gAng: 170, tint: 0, fx: 'sakura', fxN: 45, pg: 'wave', cardSh: 'disc', ttMode: 'custom', tt1: '#ffd1dc', tt2: '#fff1c9', round: 130 })),
    T('Vinyl lounge', Object.assign(own('#d99a4e', '#1c120c', '#f7e9d7'), { bg: 'grad', g1: '#2a1a10', g2: '#3b2415', g3: '#160e09', tint: 0, grain: 45, vig: 60, art: 'vinyl', artSpin: true, artSz: 72, barH: 96, ttMode: 'custom', tt1: '#e8b06a', tt2: '#c9674a', vis: 1, vCol: 'ac' })),
    T('Terminal', Object.assign(own('#5fe08f', '#050805', '#b6f5c9'), { bg: 'solid', bgCol: '#050805', tint: 0, font: 'monospace', hFont: 'monospace', tFont: 'monospace', round: 0, barR: 0, barDock: true, barLook: 'solid', wave: false, lower: 'lowercase', pg: 'dash', pgCol: 'ac', art: 'sq', cardSh: 'sq', vis: 15, vCol: 'ac', dens: 'tight', artGlow: false, hSize: 20 })),
    T('Daylight', Object.assign(own('#5b7fd6', '#ffffff', '#1d2433'), { bg: 'grad', g1: '#f3f6fb', g2: '#e3eaf6', g3: '#f7ebe6', tint: 0, ttMode: 'custom', tt1: '#4a6fd0', tt2: '#d06a5a', pgCol: 'ac', vCol: 'ac', barLook: 'solid', barOp: 80 }), 'Light'),
    T('Minimal', { logo: false, wave: false, vOn: false, hTitle: 'none', barLook: 'clear', artGlow: false, mPulse: false, dens: 'tight', icons: ['lvb', '-vbtn', 'fav', '-addpl'], sideAuto: true }, 'Just the music'),
    T('Night rain', Object.assign(own('#6c8fb8', '#0d141d'), { bg: 'grad', g1: '#0a1018', g2: '#141f2e', g3: '#1d2c3f', gAng: 180, tint: 0, fx: 'rain', fxN: 140, vig: 50, ttMode: 'custom', tt1: '#8fb6e0', tt2: '#c3d4e6', vis: 9 })),
  ];

  /** A random look whose text stays readable. */
  function random(rand) {
    const r = rand || Math.random, one = a => a[Math.floor(r() * a.length)], H = Math.floor(r() * 360);
    const hsl = (h, s, l) => { h = ((h % 360) + 360) % 360; const a = s * Math.min(l, 1 - l), g = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return hex([g(0), g(8), g(4)]); };
    const h2 = H + one([30, 60, 150, 180, 210]);
    return {
      acMode: 'custom', ac: hsl(H, .7, .68), sfMode: 'custom', sf: hsl(H, .35, .09), ttMode: 'custom', tt1: hsl(H, .75, .74), tt2: hsl(h2, .7, .74), tint: 0,
      bg: one(['grad', 'grad', 'solid', 'cover']), bgCol: hsl(H, .35, .1), g1: hsl(H, .5, .1), g2: hsl(H + 25, .45, .17), g3: hsl(h2, .5, .14), gAng: Math.floor(r() * 360), gFlow: r() < .5,
      fx: one(['none', 'none', 'stars', 'fire', 'bubble', 'ember', 'snow']), fxCol: one(['own', 'ac']), vis: one(VIS)[0], vCol: 'mix', v1: hsl(H, .85, .68), v2: hsl(h2, .85, .68),
      pg: one(['line', 'wave', 'dash', 'dot']), pgCol: one(['fg', 'ac', 'mix']), round: one([0, 50, 100, 100, 160, 260]), cs: one(['round', 'round', 'round', 'squircle', 'bevel']), art: one(['soft', 'soft', 'disc', 'vinyl']), artSpin: true, cardSh: one(['soft', 'soft', 'disc']), pp: one(['line', 'ac', 'fill']),
    };
  }

  // "Ctrl+Shift+K" style names for key presses, independent of the keyboard layout.
  const KEYN = { Space: 'Space', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Comma: ',', Period: '.', Slash: '/', Backslash: '\\', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Minus: '-', Equal: '=', Backquote: '`' };
  function combo(e) {
    const c = e.code || ''; if (!c || /^(Control|Shift|Alt|Meta|OS)/.test(c)) return '';
    const k = KEYN[c] || c.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
    return (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Shift+' : '') + (e.metaKey ? 'Super+' : '') + k;
  }

  const api = { TABS, DEFS: D, BY, LOOK, CLASSIC, SHEET, base, reskin, upgrade, lookOf, oldLook, important, PRESETS, VIS, SIDE, HOME, ICONS, CTL, EL, defaults: DEF, clean, clean1, diff, shown, on, css, pack, toCode, fromCode, safeCss, random, combo, rgb, hex, lum, same, validSel: s => SEL.test(s) };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SovrnCore = api;
})(this);
