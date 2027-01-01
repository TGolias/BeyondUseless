import React, { useEffect, useRef } from "react";
import './DiceRollerMenu.css';
import { RetroButton } from "../SimpleComponents/RetroButton";
import { playAudio, playLoopingAudio, stopLoopingAudio } from "../../SharedFunctions/AudioFunctions";
import { Die } from "../SimpleComponents/Die";
import { generateRandomDieNumber, isObject } from "../../SharedFunctions/Utils";
import { calculateAspectCollection, getAllSpellcastingFeatures, getAllSpells } from "../../SharedFunctions/TabletopMathFunctions";
import { openMenuForSpell } from "../DisplayComponents/SpellcastingDisplay";

let animationFrameId = undefined;
const updateFramesToSkip = 3;

export function DiceRollerMenu({menuConfig, addToMenuStack, setCenterScreenMenu, menuStateChangeHandler}) {
    const diceHolders = [];
    const diceElementRef = useRef([]);
    const numberOfSidesArray = [];

    const totals = [];
    const totalElementRefs = [];
    const damageTypeStrings = [];
    const newTotalIndexes = [];
    const staticNumbersPerType = [];

    const otherText = [];

    const maxDamageForCritDieRolls = calculateAspectCollection(menuConfig.playerConfigs, "maxDamageForCritDieRolls");

    if (isObject(menuConfig.diceObject)) {
        const diceTypes = Object.keys(menuConfig.diceObject);
        for (let diceTypeIndex = 0; diceTypeIndex < diceTypes.length; diceTypeIndex++) {
            const diceType = diceTypes[diceTypeIndex];
            damageTypeStrings.push(diceType);
            newTotalIndexes.push(numberOfSidesArray.length);
            staticNumbersPerType.push(0);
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

                                let rollMaxDamage = false;
                                if (menuConfig.criticalHit && maxDamageForCritDieRolls && i < (numberofDice / 2)) {
                                    rollMaxDamage = true;
                                }
                                diceToRoll.push(<Die numberOfSides={dieNumber} isCurrentlySelected={elementIndex === menuConfig.allDieRolls.length} diceElementRef={setElementRef} onClickHandler={() => {
                                    if (elementIndex === menuConfig.allDieRolls.length) {
                                        rollADie(menuConfig, menuStateChangeHandler, diceElementRef, numberOfSidesArray, rollMaxDamage);
                                    }
                                } }></Die>);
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

                            staticNumbersPerType[staticNumbersPerType.length - 1] += diceObjectValue;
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

        if (menuConfig.allDieRolls.length === 0) {
            if (menuConfig.actionType === "Attack") {
                const spellCastingFeatures = getAllSpellcastingFeatures(menuConfig.playerConfigs);
                const playerSpells = getAllSpells(menuConfig.playerConfigs, spellCastingFeatures);
                const smites = playerSpells.filter(spell => spell.name.endsWith(" Smite"));
                if (smites.length) {
                    for (const smite of smites) {
                        if (otherText.length) {
                            otherText.push(<br></br>);
                        }
                        otherText.push(<>
                            <div className="diceRollerMenuDiceHolder">
                                <RetroButton text={smite.name + "?"} onClickHandler={() => {
                                    addToMenuStack({ menuType: "DiceRollerMenu", menuConfig: menuConfig });
                                    openMenuForSpell(menuConfig.playerConfigs, smite, setCenterScreenMenu);
                                }} showTriangle={false} disabled={false}></RetroButton>
                            </div>
                        </>);
                    }
                }         
            }

            if (!menuConfig.criticalHit) {
                if (otherText.length) {
                    otherText.push(<br></br>);
                }
                otherText.push(<>
                    <div className="diceRollerMenuDiceHolder">
                        <RetroButton text={"Critical Hit?"} onClickHandler={() => {
                            if (animationFrameId) {
                                cancelAnimationFrame(animationFrameId);
                            }
                            menuStateChangeHandler(menuConfig, "criticalHit", true);
                        }} showTriangle={false} disabled={false}></RetroButton>
                    </div>
                </>);
            }
        }

        setUpDiceScamblingEffect(diceElementRef, totalElementRefs, numberOfSidesArray, newTotalIndexes, staticNumbersPerType, damageTypeStrings);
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
                setCenterScreenMenu({ show: false, menuType: undefined, data: undefined });
            }} showTriangle={false} disabled={menuConfig.allDieRolls.length < numberOfSidesArray.length}></RetroButton>
        </div>
    </>);
}

function setUpDiceScamblingEffect(diceElementRef, totalElementRefs, numberOfSidesArray, newTotalIndexes, staticNumbersPerType, damageTypeStrings) {
    useEffect(() => {
        playLoopingAudio("dicerollloopaudio");
        const scrabledNumbersArray = []
        for (let i = 0; i < numberOfSidesArray.length; i++) {
            const scrambledNumbersSequence = generateScrambledNumberSequence(numberOfSidesArray[i]);
            scrabledNumbersArray.push(scrambledNumbersSequence);
        }

        const update = () => {
            let allValuesSet = true;

            let total = 0;
            let totalType = 0;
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
                         total += parseInt(value);
                    } else {
                        allValuesSet = false;

                        const scrambledNumbersSequence = scrabledNumbersArray[i];
                        const currentScrambledNumberIndex = parseInt(singleDiceElementRef.getAttribute("aria-index") ?? 0);
                        const scrambledNumber = scrambledNumbersSequence[currentScrambledNumberIndex];
                        total += scrambledNumber;

                        const currentFrame = parseInt(singleDiceElementRef.getAttribute("aria-frame") ?? 0);
                        if (currentFrame === 0) {
                            singleDiceElementRef.textContent = scrambledNumber;
                            const nextIndex = (currentScrambledNumberIndex + 1) % scrambledNumbersSequence.length;
                            singleDiceElementRef.setAttribute("aria-index", nextIndex);
                        }
                        const nextFrame = (currentFrame + 1) % (updateFramesToSkip + 1);
                        singleDiceElementRef.setAttribute("aria-frame", nextFrame);
                    }
                } else {
                    allValuesSet = false;
                }

                if (i === numberOfSidesArray.length - 1 || (totalType < newTotalIndexes.length - 1 && newTotalIndexes[totalType + 1] - 1 <= i)) {
                    const scrambledTotal = staticNumbersPerType[totalType] + total;
                    totalElementRefs[totalType].current.textContent = scrambledTotal + " " + damageTypeStrings[totalType];

                    total = 0;
                    totalType++;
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
    }, [numberOfSidesArray]);
}

function rollADie(menuConfig, menuStateChangeHandler, diceElementRef, numberOfSidesArray, rollMaxDamage) {
    if (diceElementRef && diceElementRef.current && diceElementRef.current.length) {
        const newDieRolls = [...menuConfig.allDieRolls]
        let nextIndex = menuConfig.allDieRolls.length;
        if (nextIndex < diceElementRef.current.length) {
            playAudio("dicerollhitaudio");
            
            const numberOfSides = numberOfSidesArray[nextIndex];
            const randomNumber = rollMaxDamage ? numberOfSides : generateRandomDieNumber(numberOfSides);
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