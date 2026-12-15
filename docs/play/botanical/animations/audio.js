export function createAudio(){
  let audio,mixer,noise;const voices=new Set();
  function unlockAudio(enabled){
    if(!enabled)return;
    try{
      if(!audio){audio=new (window.AudioContext||window.webkitAudioContext)();mixer=audio.createGain();mixer.gain.value=.62;mixer.connect(audio.destination);}
      audio.resume().catch(()=>{});
    }catch{}
  }
  function note(frequency,when,duration,volume,end=frequency,attack=.004){
    if(!audio)return;
    const o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(frequency,when);o.frequency.exponentialRampToValueAtTime(end,when+duration);
    g.gain.setValueAtTime(.0001,when);g.gain.exponentialRampToValueAtTime(volume,when+attack);g.gain.exponentialRampToValueAtTime(.0001,when+duration);
    o.connect(g);g.connect(mixer);const stop=()=>{try{o.stop();}catch{}o.disconnect();g.disconnect();voices.delete(stop);};
    voices.add(stop);o.onended=stop;o.start(when);o.stop(when+duration+.02);return stop;
  }
  function playSound(type,enabled){
    if(!enabled)return;unlockAudio(true);if(!audio)return;const now=audio.currentTime;
    if(['pickup','place','clink','seal'].includes(type)){
      const pickup=type==='pickup',seal=type==='seal',volume=pickup?.018:seal?.035:.027;
      const partials=seal?[1640,2732,4080]:[1910,3174,4630];
      partials.forEach((f,i)=>note(f,now,.28-i*.055,volume/(1+i*1.8)));
      if(!pickup&&!seal)note(270,now,.07,.018,190);
    }else if(type==='bloom'){
      [880,1108,1318].forEach((f,i)=>note(f,now+i*.085,.5,.018));
    }else if(type==='win'){
      [523,659,784,1046].forEach((f,i)=>note(f,now+i*.13,.85,.028));
    }
  }
  function startPour(enabled,{duration=600}={}){
    if(!enabled)return ()=>{};unlockAudio(true);if(!audio)return ()=>{};
    try{
      if(!noise){noise=audio.createBuffer(1,Math.floor(audio.sampleRate*2),audio.sampleRate);const data=noise.getChannelData(0);let smooth=0;for(let i=0;i<data.length;i++){smooth=.97*smooth+.03*(Math.random()*2-1);data[i]=smooth;}}
      const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain(),lfo=audio.createOscillator(),depth=audio.createGain();
      source.buffer=noise;source.loop=true;filter.type='lowpass';filter.frequency.value=650;filter.Q.value=.3;
      const now=audio.currentTime,seconds=Math.max(.12,duration/1000);
      // Filtering already removes a lot of energy: keep the trickle audible
      // without bringing back the old bright hiss or rapid pulsing.
      gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(.09,now+Math.min(.18,seconds*.35));
      gain.gain.setValueAtTime(.09,now+seconds*.7);gain.gain.linearRampToValueAtTime(.0001,now+seconds+.16);
      lfo.frequency.value=1.2;depth.gain.value=.0045;lfo.connect(depth);depth.connect(gain.gain);source.connect(filter);filter.connect(gain);gain.connect(mixer);
      let stopped=false;const pourNotes=[];const disconnect=()=>{source.disconnect();filter.disconnect();gain.disconnect();lfo.disconnect();depth.disconnect();voices.delete(stop);};
      const stop=()=>{if(stopped)return;stopped=true;pourNotes.forEach(stopNote=>stopNote?.());const at=audio.currentTime;gain.gain.cancelScheduledValues(at);gain.gain.setTargetAtTime(.0001,at,.045);try{source.stop(at+.22);lfo.stop(at+.22);}catch{}}
      source.onended=disconnect;voices.add(stop);source.start();lfo.start();
      // Sparse, rounded water notes, without the rapid bright pitch drops.
      for(let i=0;i<Math.floor(duration/280);i++)pourNotes.push(note(430+(i%3)*32,now+.08+i*.28,.22,.0075,390+(i%2)*24,.035));
      source.stop(now+seconds+.22);lfo.stop(now+seconds+.22);return stop;
    }catch{return ()=>{};}
  }
  function cancel(){[...voices].forEach(stop=>stop());}
  function destroy(){cancel();if(audio){const context=audio;context.close().catch(()=>{});audio=undefined;mixer=undefined;noise=undefined;}}
  return {unlockAudio,playSound,startPour,cancel,destroy};
}
