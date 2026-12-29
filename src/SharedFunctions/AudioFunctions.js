const soundFileCollection = {
    castspellaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/castspell.ogg",
    dicerollhitaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/dicerollhit.ogg",
    dicerollloopaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/dicerollloop.ogg",
    dicerollstartaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/dicerollstart.ogg",
    damageaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/damage.ogg",
    fireballaudio1: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/fireball1.ogg",
    fireballaudio2: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/fireball2.ogg",
    fireballaudio3: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/fireball3.ogg",
    fireballaudio4: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/fireball4.ogg",
    fireballaudio5: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/fireball5.ogg",
    getitemaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/getitem.ogg",
    gunaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/gun.ogg",
    healaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/heal.ogg",
    hitdiespentaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/hitdiespent.ogg",
    levelupaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/levelup.ogg",
    longrestaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/longrest.ogg",
    lowhpaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/lowhp.ogg",
    magicgunaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/magicgun.ogg",
    menuaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/menu.ogg",
    restoreaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/restore.ogg",
    reviveaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/revive.ogg",
    saveaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/save.ogg",
    selectionaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/selection.ogg",
    shortrestaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/shortrest.ogg",
    youdiedaudio: "https://raw.githubusercontent.com/TGolias/DNDConfigObjects/master/Sounds/youdied.ogg",
};

const loadedSoundMap = {
};

const loadingSoundMap = {
};

async function getSound(soundName) {
    let loadedSound = loadedSoundMap[soundName];
    if (loadedSound) {
        return loadedSound;
    }

    let loadingSoundPromise = loadingSoundMap[soundName];
    if (loadingSoundPromise) {
        await loadingSoundPromise;

        // After the promise finishes, that sound should be in loadedSoundMap.
        return loadedSoundMap[soundName];
    }

    // It hasn't been loaded prior and it isn't loading currently... It's up to us to load it!
    const promiseToLoadNewSound = loadNewSound(soundName);

    // Before we wait for the promise to resolve, let's put it in our map, just in case others try to play the sound before it resolves, that way two of us aren't trying to do the same work at the same time.
    loadingSoundMap[soundName] = promiseToLoadNewSound;

    await promiseToLoadNewSound;

    // Remove it from the loading collection.
    delete loadingSoundMap[soundName];

    // It should be in the loaded collection now.
    return loadedSoundMap[soundName];
}

async function loadNewSound(soundName) {
    const audioContext = new AudioContext();
    const soundUrl = soundFileCollection[soundName];
    if (!soundUrl) {
        throw new Error("'" + soundName + "' entry not found in soundFileCollection!")
    }
    const response = await fetch(soundUrl);

    const buffer = await audioContext.decodeAudioData(await response.arrayBuffer());

    const channelData = buffer.getChannelData(0);
    const sampleRate = buffer.sampleRate;

    // Trim out any silence at the beginning and end of the sound.
    const startSample = findZeroCrossing(channelData, 0, 1);
    const endSample = findZeroCrossing(channelData, channelData.length - 1, -1);

    loadedSoundMap[soundName] = { audioContext, buffer, sampleRate, startSample, endSample };
}

/**
 * This finds the index where sound starts or stops by checking each of the waveforms until it finds one that isn't zero.
 * For our audio that loops, this is especially important, so that there isn't any silence.
 */
function findZeroCrossing(channelData, startIndex, searchDirection) {
    let i = startIndex;
    for (let step = 0; step < channelData.length; step++) {
        const current = channelData[i];
        const next = channelData[i + searchDirection];
        if (next === undefined) break;

        // Check if the waveform is not zero... aka, check if there is any sound happening yet.
        if ((current >= 0 && next <= 0) || (current <= 0 && next >= 0)) {
            return i;
        }
        i += searchDirection;
    }
    return startIndex;
}

export async function playAudio(soundName) {
    const sound = await getSound(soundName);
    createAndStartAudioFromSound(sound, false);
}

const loopingSources = {};

export async function playLoopingAudio(soundName) {
    // First, see if this looping audio is in the middle of loading first, and if so, wait for that...
    let loadingSoundPromise = loadingSoundMap[soundName];
    if (loadingSoundPromise) {
        await loadingSoundPromise;
    }

    // Now, check if it's already looping or not.
    if (loopingSources[soundName]) {
        // It's already looping. Ignore this request...
        return;
    }

    const sound = await getSound(soundName);
    const source = createAndStartAudioFromSound(sound, true);

    if (!loopingSources[soundName]) {
        loopingSources[soundName] = source;
    } else {
        // A race condition happened... Stop this sound, there was already one that was up.
        source.stop();
    }
}

export function stopLoopingAudio(soundName) {
    const loopingSource = loopingSources[soundName];
    if (!loopingSource) {
        // That sound isn't even looping... Ignore this request...
        return;
    }
    loopingSource.stop();
    delete loopingSources[soundName];
}

function createAndStartAudioFromSound(sound, isLooping) {
    const source = sound.audioContext.createBufferSource();

    source.buffer = sound.buffer;
    source.loopStart = sound.startSample / sound.sampleRate;
    source.loopEnd = sound.endSample / sound.sampleRate;
    if (isLooping) {
        source.loop = true;
    }
    source.connect(sound.audioContext.destination);

    source.start(0, sound.loopStart);

    return source;
}