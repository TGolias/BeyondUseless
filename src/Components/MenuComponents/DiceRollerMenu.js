import React, { useCallback, useEffect, useRef } from "react";
import './DiceRollerMenu.css';
import { RetroButton } from "../SimpleComponents/RetroButton";
import { playAudio, playLoopingAudio, stopLoopingAudio } from "../../SharedFunctions/AudioFunctions";
import { Die } from "../SimpleComponents/Die";
import { generateRandomDieNumber, isObject } from "../../SharedFunctions/Utils";

let animationFrameId = undefined;
const updateFramesToSkip = 3;

export function DiceRollerMenu({menuConfig, setCenterScreenMenu, menuStateChangeHandler}) {
    const diceHolders = [];
    const diceElementRef = useRef([]);
    const numberOfSidesArray = [];

    const totals = [];
    const totalElementRefs = [];

    const otherText = [];

    if (isObject(menuConfig.diceObject)) {
        const diceTypes = Object.keys(menuConfig.diceObject);
        for (let diceTypeIndex = 0; diceTypeIndex < diceTypes.length; diceTypeIndex++) {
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
                            let numberofDice = diceObjectValue;
                            if (menuConfig.criticalHit) {
                                numberofDice *= 2;
                            }
                            for (let i = 0; i < numberofDice; i++) {
                                const elementIndex = numberOfSidesArray.length;
                                const setElementRef = (node) => { diceElementRef.current[elementIndex] = node; };
                                numberOfSidesArray.push(dieNumber);

                                if (diceToRoll.length > 0) {
                                    diceToRoll.push(<span>+</span>);
                                }
                                diceToRoll.push(<Die numberOfSides={dieNumber} isCurrentlySelected={elementIndex === menuConfig.allDieRolls.length} diceElementRef={setElementRef} onClickHandler={() => rollADie(menuConfig, menuStateChangeHandler, diceElementRef, numberOfSidesArray)}></Die>);
                                if (diceElementRef && diceElementRef.current && diceElementRef.current.length && diceElementRef.current[elementIndex] && diceElementRef.current[elementIndex].getAttribute("aria-value")) {
                                    const valueSet = diceElementRef.current[elementIndex].getAttribute("aria-value");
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

        if (!menuConfig.criticalHit && menuConfig.allDieRolls.length === 0) {
            otherText.push(<>
                <div className="diceRollerMenuDiceHolder">
                    <RetroButton text={"Critical Hit?"} onClickHandler={() => {
                        if (animationFrameId) {
                            cancelAnimationFrame(animationFrameId);
                        }
                        menuStateChangeHandler(menuConfig, "criticalHit", true);
                    }} showTriangle={false} disabled={false}></RetroButton>
                </div>
            </>)
        }

        setUpDiceScamblingEffect(diceElementRef, totalElementRefs, numberOfSidesArray);
    }

    return (<>
        <div className="diceRollerMenuVertical diceRollerMenuText">
            <div className="diceRollerMenuTitle"><b>{menuConfig.rollTitle}</b></div>
            <br></br>
            {diceHolders}
            <br></br>
            {totals}
            <br></br>
            {otherText}
        </div>
        <div className="centerMenuSeperator"></div>
        <div className="diceRollerMenuHorizontal">
            <RetroButton text={"OK"} onClickHandler={() => {
                stopLoopingAudio("dicerollloopaudio");
                setCenterScreenMenu({ show: false, menuType: undefined, data: undefined })
            }} showTriangle={false} disabled={menuConfig.allDieRolls.length < numberOfSidesArray.length}></RetroButton>
        </div>
    </>);
}

function setUpDiceScamblingEffect(diceElementRef, totalElementRefs, numberOfSidesArray) {
    useEffect(() => {
        playLoopingAudio("dicerollloopaudio");
        const scrabledNumbersArray = []
        for (let i = 0; i < numberOfSidesArray.length; i++) {
            const scrambledNumbersSequence = generateScrambledNumberSequence(numberOfSidesArray[i]);
            scrabledNumbersArray.push(scrambledNumbersSequence);
        }

        const update = () => {
            let allValuesSet = true;
            for (let i = 0; i < numberOfSidesArray.length; i++) {
                if (i >= diceElementRef.current.length) {
                    // All Dice Element Refs aren't set yet.
                    allValuesSet = false;
                    break;
                }
                const singleDiceElementRef = diceElementRef.current[i];
                if (singleDiceElementRef) {
                    const value = singleDiceElementRef.getAttribute("aria-value");
                    if (value) {
                         singleDiceElementRef.textContent = value;
                    } else {
                        allValuesSet = false;
                        const currentFrame = parseInt(singleDiceElementRef.getAttribute("aria-frame") ?? 0);
                        if (currentFrame === 0) {
                            const scrambledNumbersSequence = scrabledNumbersArray[i];
                            const currentScrambledNumberIndex = parseInt(singleDiceElementRef.getAttribute("aria-index") ?? 0);
                            singleDiceElementRef.textContent = scrambledNumbersSequence[currentScrambledNumberIndex];
                            const nextIndex = (currentScrambledNumberIndex + 1) % scrambledNumbersSequence.length;
                            singleDiceElementRef.setAttribute("aria-index", nextIndex);
                        }
                        const nextFrame = (currentFrame + 1) % (updateFramesToSkip + 1);
                        singleDiceElementRef.setAttribute("aria-frame", nextFrame);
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
    }, numberOfSidesArray);
}

function rollADie(menuConfig, menuStateChangeHandler, diceElementRef, numberOfSidesArray) {
    if (diceElementRef && diceElementRef.current && diceElementRef.current.length) {
        const newDieRolls = [...menuConfig.allDieRolls]
        let nextIndex = menuConfig.allDieRolls.length;
        if (nextIndex < diceElementRef.current.length) {
            playAudio("dicerollhitaudio");
            
            const randomNumber = generateRandomDieNumber(numberOfSidesArray[nextIndex]);
            newDieRolls.push(randomNumber);

            diceElementRef.current[nextIndex].textContent = randomNumber;
            diceElementRef.current[nextIndex].setAttribute("aria-value", randomNumber);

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