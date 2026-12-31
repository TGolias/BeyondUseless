import React, { useEffect, useRef } from "react";
import './DiceRollerMenu.css';
import { RetroButton } from "../SimpleComponents/RetroButton";
import { playAudio, playLoopingAudio, stopLoopingAudio } from "../../SharedFunctions/AudioFunctions";
import { Die } from "../SimpleComponents/Die";
import { generateRandomDieNumber, isObject } from "../../SharedFunctions/Utils";

const updateFramesToSkip = 3;

export function DiceRollerMenu({menuConfig, setCenterScreenMenu, menuStateChangeHandler}) {
    playLoopingAudio("dicerollloopaudio");
    
    const diceHolders = [];
    const diceElementRefs = [];
    const numberOfSidesArray = [];

    const totals = [];
    const totalElementRefs = [];
    const newTypeIndexes = [];

    if (isObject(menuConfig.diceObject)) {
        const diceTypes = Object.keys(menuConfig.diceObject);
        for (let diceTypeIndex = 0; diceTypeIndex < diceTypes.length; diceTypeIndex++) {
            newTypeIndexes.push(diceElementRefs.length);
            const diceType = diceTypes[diceTypeIndex];
            let total = 0;
            const diceToRoll = [];
            const diceObject = menuConfig.diceObject[diceType];
            const diceObjectKeys = Object.keys(diceObject);
            if (diceObjectKeys.length > 0) {
                const sortedDiceObjectKeys = diceObjectKeys.sort((a, b) => {
                    const aIsDice = a.startsWith("d");
                    const bIsDice = b.startsWith("d");
                    if (aIsDice && bIsDice) {
                        const aNum = parseInt(a.substring(0));
                        const bNum = parseInt(b.substring(0));
                        // We want to start with the largest dice first.
                        return bNum - aNum;
                    } else if (aIsDice) {
                        return -1;
                    } else {
                        return 1;
                    }
                });
                for (let diceObjectKey of sortedDiceObjectKeys) {
                    const diceObjectValue = diceObject[diceObjectKey];
                    if (diceObjectValue !== 0) {
                        if (diceObjectKey.startsWith("d")) {
                            const dieNumber = parseInt(diceObjectKey.substring(1));
                            for (let i = 0; i < diceObjectValue; i++) {
                                const diceElementRef = useRef(null);
                                diceElementRefs.push(diceElementRef);
                                numberOfSidesArray.push(dieNumber);

                                if (diceToRoll.length > 0) {
                                    diceToRoll.push(<span>+</span>);
                                }
                                diceToRoll.push(<Die numberOfSides={dieNumber} isCurrentlySelected={false} diceElementRef={diceElementRef}></Die>);
                                if (diceElementRef && diceElementRef.current && diceElementRef.current.getAttribute("aria-value")) {
                                    const valueSet = diceElementRef.current.getAttribute("aria-value");
                                    total += parseInt(valueSet);
                                }
                            }
                        } else {
                            if (diceToRoll.length > 0) {
                                diceToRoll.push(<span>+</span>);
                            }
                            diceToRoll.push(<span>{diceObjectValue}</span>);
                            total += parseInt(diceObjectValue);
                        }
                    }
                }
            }

            diceToRoll.push(<span>{diceType}</span>);
            diceHolders.push(<div className="diceRollerMenuDiceHolder">{diceToRoll}</div>);

            const totalElementRef = useRef(null);
            totals.push(<div ref={totalElementRef} className="diceRollerMenuDiceHolder"><b>{total + " " + diceType}</b></div>);
            totalElementRefs.push(totalElementRef);
        }

        setUpAnimationEffect(diceElementRefs, totalElementRefs, numberOfSidesArray);
    }

    return (<>
        <div className="diceRollerMenuVertical diceRollerMenuText" onClick={() => rollADie(menuConfig, menuStateChangeHandler, diceElementRefs, numberOfSidesArray)}>
            <div className="diceRollerMenuTitle"><b>{menuConfig.rollTitle}</b></div>
            {diceHolders}
            {totals}
        </div>
        <div className="centerMenuSeperator"></div>
        <div className="diceRollerMenuHorizontal">
            <RetroButton text={"OK"} onClickHandler={() => {
                stopLoopingAudio("dicerollloopaudio");
                setCenterScreenMenu({ show: false, menuType: undefined, data: undefined })
            }} showTriangle={false} disabled={menuConfig.allDieRolls.length < diceElementRefs.length}></RetroButton>
        </div>
    </>);
}

function setUpAnimationEffect(diceElementRefs, totalElementRefs, numberOfSidesArray) {
    useEffect(() => {
        let animationFrameId;
        const scrabledNumbersArray = []
        for (let i = 0; i < diceElementRefs.length; i++) {
            const scrambledNumbersSequence = generateScrambledNumberSequence(numberOfSidesArray[i]);
            scrabledNumbersArray.push(scrambledNumbersSequence);
        }

        const update = () => {
            let allValuesSet = true;
            for (let i = 0; i < diceElementRefs.length; i++) {
                const diceElementRef = diceElementRefs[i];
                if (diceElementRef.current) {
                    const value = diceElementRef.current.getAttribute("aria-value");
                    if (value) {
                         diceElementRef.current.textContent = value;
                    } else {
                        allValuesSet = false;
                        const currentFrame = parseInt(diceElementRef.current.getAttribute("aria-frame") ?? 0);
                        if (currentFrame === 0) {
                            const scrambledNumbersSequence = scrabledNumbersArray[i];
                            const currentScrambledNumberIndex = parseInt(diceElementRef.current.getAttribute("aria-index") ?? 0);
                            diceElementRef.current.textContent = scrambledNumbersSequence[currentScrambledNumberIndex];
                            const nextIndex = (currentScrambledNumberIndex + 1) % scrambledNumbersSequence.length;
                            diceElementRef.current.setAttribute("aria-index", nextIndex);
                        }
                        const nextFrame = (currentFrame + 1) % (updateFramesToSkip + 1);
                        diceElementRef.current.setAttribute("aria-frame", nextFrame);
                    }
                } else {
                    allValuesSet = false;
                }
            }

            if (allValuesSet) {
                stopLoopingAudio("dicerollloopaudio");
            } else {
                animationFrameId = requestAnimationFrame(update);
            }
        };

        animationFrameId = requestAnimationFrame(update);

        // Always clean up on unmount
        return () => {
            stopLoopingAudio("dicerollloopaudio");
            cancelAnimationFrame(animationFrameId);
        }
    }, []);
}

function rollADie(menuConfig, menuStateChangeHandler, diceElementRefs, numberOfSidesArray) {
    if (diceElementRefs.length) {
        const newDieRolls = [...menuConfig.allDieRolls]
        let nextIndex = menuConfig.allDieRolls.length;
        if (nextIndex < diceElementRefs.length) {
            playAudio("dicerollhitaudio");
            
            const randomNumber = generateRandomDieNumber(numberOfSidesArray[nextIndex]);
            newDieRolls.push(randomNumber);

            diceElementRefs[nextIndex].current.textContent = randomNumber;
            diceElementRefs[nextIndex].current.setAttribute("aria-value", randomNumber);

            menuStateChangeHandler(menuConfig, "allDieRolls", newDieRolls);
        }
    }
}

function generateScrambledNumberSequence(numberOfSides) {
    const newScrambledNumberSequence = [];
    const scrambledNumberHashMap = {};
    for (let i = 0; i < numberOfSides; i++) {
        let nextNumber = generateRandomDieNumber(numberOfSides - i);
        
        while (scrambledNumberHashMap[nextNumber]) {
            // If this number is already in the scramble sequence, try the next number right after this.
            nextNumber = (nextNumber % numberOfSides) + 1;
        }
        scrambledNumberHashMap[nextNumber] = true;
        newScrambledNumberSequence.push(nextNumber);
    }
    return newScrambledNumberSequence;
}