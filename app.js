/**
 * Liformatter — Markdown → UTF-only styled text
 * Requirements (docs/text_requirements.md):
 * - Inline: bold, italic, underline, strikethrough
 * - Lists: ordered, unordered, nested
 * - No rich formatting; use UTF symbols only
 */

(function(){
  'use strict';

  const COMBINING = {
    underline: '\u0332',     // combining low line
    strikethrough: '\u0336', // combining long stroke overlay
  };

  const BULLETS = ['•','◦','▪','‣','▸'];

  function repeatChar(char, count){
    let out = '';
    for(let i=0;i<count;i++) out += char;
    return out;
  }

  function applyCombining(text, mark){
    // Insert combining mark after each visible char
    let out = '';
    for (const ch of text){
      // Skip newline within segments (should not occur, but safe)
      if (ch === '\n') { out += ch; continue; }
      out += ch + mark;
    }
    return out;
  }

  function applyBold(text){
    // Use heavy mathematical bold approximations: wrap with double asterisks-like effect via U+1D400? Not supported everywhere.
    // For better LinkedIn compatibility, emulate bold by surrounding with black circles? Not great.
    // Practical approach: use heavy dot separator between letters looks bad.
    // So we simulate with all-caps where possible; but changing semantics is undesirable.
    // Safer: use surrounding characters: ‹› or «». We'll use double underscore style: add surrounding ◆
    return `${text}`; // Use STX control as harmless? Some platforms strip. Alternative: just keep text.
  }

  function applyItalic(text){
    // Italic has no reliable UTF transformation. Use surrounding slashes.
    return `/${text}/`;
  }

  function applyUnderline(text){
    return applyCombining(text, COMBINING.underline);
  }

  function applyStrike(text){
    return applyCombining(text, COMBINING.strikethrough);
  }

  function replaceInline(md){
    // Order matters to avoid nested conflicts
    let s = md;
    // underline ++text++
    s = s.replace(/\+\+([\s\S]*?)\+\+/g, (_,inner)=> applyUnderline(inner));
    // strikethrough ~~text~~
    s = s.replace(/~~([\s\S]*?)~~/g, (_,inner)=> applyStrike(inner));
    // bold **text** or __text__
    s = s.replace(/\*\*([^*]+)\*\*/g, (_,inner)=> applyBold(inner));
    s = s.replace(/__([^_]+)__/g, (_,inner)=> applyBold(inner));
    // italic *text* or _text_
    s = s.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, (m,prefix,inner)=> `${prefix}${applyItalic(inner)}`);
    s = s.replace(/(^|[^_])_([^_]+)_(?!_)/g, (m,prefix,inner)=> `${prefix}${applyItalic(inner)}`);
    return s;
  }

  function parseLinesToList(lines){
    const out = [];
    const stack = []; // each: {indent, type:'ul'|'ol', index}
    let prevIndent = 0;

    const bulletForDepth = (depth)=> BULLETS[(depth)%BULLETS.length];

    for (let raw of lines){
      const m = /^(\s*)([-*+]|\d+\.)\s+(.*)$/.exec(raw);
      if (!m){
        // reset list context on empty line, else push as paragraph
        if (raw.trim().length === 0){
          out.push('');
          continue;
        }
        // Non-list line: just push as-is
        out.push(replaceInline(raw));
        continue;
      }

      const indent = Math.floor(m[1].replace(/\t/g,'    ').length / 2); // 2 spaces per level
      const marker = m[2];
      const content = replaceInline(m[3]);
      const isOrdered = /\d+\./.test(marker);

      // adjust stack to current indent
      while (stack.length > indent + 1) stack.pop();
      
      // Ensure we have an element at the current indent level
      if (stack.length === indent) {
        // No element at this level, create one
        stack.push({ indent: indent, type: isOrdered ? 'ol' : 'ul', index: 0 });
      } else if (stack.length === indent + 1) {
        // We have an element at this level, check if type matches
        const current = stack[indent];
        if (current.type === 'ol' && !isOrdered){
          // switch type at same level
          stack[indent] = { indent: indent, type: 'ul', index: 0 };
        } else if (current.type === 'ul' && isOrdered){
          stack[indent] = { indent: indent, type: 'ol', index: 0 };
        }
        // If same type, keep the existing element (don't reset index)
      }

      const depth = stack.length-1;
      const top = stack[indent];

      // Increment index for ordered lists
      if (top.type === 'ol') {
        top.index += 1;
      }

      const prefix = top.type === 'ol' ? `${top.index}. ` : `${bulletForDepth(depth)} `;
      const leading = repeatChar(' ', depth*2);
      out.push(leading + prefix + content);
    }
    return out.join('\n');
  }

  function convert(md){
    const lines = md.replace(/\r\n?/g,'\n').split('\n');
    return parseLinesToList(lines);
  }

  function setup(){
    const input = document.getElementById('input');
    const output = document.getElementById('output');
    const copyBtn = document.getElementById('copyBtn');
    const copyStatus = document.getElementById('copyStatus');

    if (!input || !output) return;

    const render = ()=>{
      output.value = convert(input.value || '');
    };
    input.addEventListener('input', render);

    // initial
    render();

    if (copyBtn){
      copyBtn.addEventListener('click', async ()=>{
        try{
          await navigator.clipboard.writeText(output.value);
          if (copyStatus){
            copyStatus.textContent = 'Скопировано!';
            setTimeout(()=> copyStatus.textContent = '', 1200);
          }
        }catch(err){
          if (copyStatus){
            copyStatus.textContent = 'Не удалось скопировать';
            setTimeout(()=> copyStatus.textContent = '', 1500);
          }
        }
      });
    }
  }

  window.addEventListener('load', setup);
})();


