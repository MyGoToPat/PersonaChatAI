// Server-side Actor - Converts Director JSON to SSML

import { DirectorOutput } from './director';

export function actorProcess(directorOutput: DirectorOutput): string {
  const { style, segments } = directorOutput;

  // Map abstract style settings to concrete SSML values
  const mapRate = (pace?: string): string => {
    switch(pace) {
      case 'slow': return '85%';
      case 'fast': return '115%';
      default: return '100%'; // medium
    }
  };

  const mapVolume = (vol?: string): string => {
    switch(vol) {
      case 'soft': return 'soft';
      case 'loud': return 'loud';
      default: return 'medium';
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
      ssml += `        <emphasis level="strong">${escapeXml(seg.text)}</emphasis>\n`;
    } else if (seg.emphasis === 'moderate') {
      ssml += `        <emphasis level="moderate">${escapeXml(seg.text)}</emphasis>\n`;
    } else {
      ssml += `        ${escapeXml(seg.text)}\n`;
    }
    
    ssml += `      </prosody>\n`;
    ssml += `      <break time="${seg.pause_ms_after}ms"/>\n`;
    ssml += `    </s>\n`;
  });

  ssml += `  </prosody>\n</speak>`;
  
  return ssml;
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}
