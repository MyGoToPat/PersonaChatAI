import { DirectorOutput } from './director';

// The Actor takes the Director's structured JSON and converts it to SSML
export function actorProcess(directorOutput: DirectorOutput): string {
  const { style, segments } = directorOutput;

  // Map abstract style settings to concrete SSML values
  const mapRate = (pace?: string) => {
    switch(pace) {
      case 'slow': return '0.85';
      case 'fast': return '1.15';
      default: return '1.0'; // medium
    }
  };

  const mapVolume = (vol?: string) => {
    switch(vol) {
      case 'soft': return '-10%';
      case 'loud': return '+10%';
      default: return 'default'; // medium
    }
  };

  const globalRate = mapRate(style.pace);
  const globalVolume = mapVolume(style.volume);

  // Build the SSML string
  let ssml = `<speak>\n  <prosody rate="${globalRate}" volume="${globalVolume}">\n`;

  segments.forEach(seg => {
    const rate = seg.pace ? mapRate(seg.pace) : globalRate;
    const volume = seg.volume ? mapVolume(seg.volume) : globalVolume;
    
    ssml += `    <s>\n`;
    ssml += `      <prosody rate="${rate}" volume="${volume}">\n`;
    
    if (seg.emphasis === 'strong') {
      ssml += `        <emphasis level="strong">${seg.text}</emphasis>\n`;
    } else if (seg.emphasis === 'moderate') {
      ssml += `        <emphasis level="moderate">${seg.text}</emphasis>\n`;
    } else {
      ssml += `        ${seg.text}\n`;
    }
    
    ssml += `      </prosody>\n`;
    ssml += `      <break time="${seg.pause_ms_after}ms"/>\n`;
    ssml += `    </s>\n`;
  });

  ssml += `  </prosody>\n</speak>`;
  
  return ssml;
}
