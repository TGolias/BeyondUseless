import React from "react";
import './SpellMenu.css';
import { SpellPageComponent } from "../PageComponents/SpellPageComponent";
import { calculateAspectCollection, findResourceFromAllResources, getAdditionalSpellcastingUserInputs, getAllSelectedMetamagicOptions, getPactSlotLevel, getSpellcastingLevel } from "../../SharedFunctions/TabletopMathFunctions";
import { RetroButton } from "../SimpleComponents/RetroButton";
import { getCollection, getNameDictionaryForCollection } from "../../Collections";
import { UseOnSelfComponent } from "../SharedComponents/UseOnSelfComponent";
import { UserInputsComponent } from "../SharedComponents/UserInputsComponent";
import { tryAddOwnActiveEffectOnSelf } from "../../SharedFunctions/ActiveEffectsFunctions";
import { UseSpellSlotComponent } from "../SharedComponents/UseSpellSlotComponent";
import { MetamagicComponent } from "../SharedComponents/MetamagicComponent";
import { SetRemainingUsesForResource } from "../../SharedFunctions/ResourcesFunctions";
import { GetHeldItemsWithPlayerItem } from "../../SharedFunctions/EquipmentFunctions";
import { deepCloneToMakeChange } from "../../SharedFunctions/Utils";

export function SpellMenu({sessionId, playerConfigs, addToMenuStack, setCenterScreenMenu, menuConfig, menuStateChangeHandler, inputChangeHandler}) {
    const playerConfigsClone = {...playerConfigs};
    playerConfigsClone.currentStatus = {...playerConfigsClone.currentStatus};

    // Create the config for this component.
    let isRitual = false;
    if (Array.isArray(menuConfig.spell.castingTime)) {
        isRitual = menuConfig.spell.castingTime.includes("Ritual");
    } else {
        isRitual = menuConfig.spell.castingTime === "Ritual"
    }

    let remainingFreeUses = 0;
    if (menuConfig.spell.freeUses) {
        if (playerConfigsClone.currentStatus && playerConfigsClone.currentStatus.remainingFreeSpellUses && playerConfigsClone.currentStatus.remainingFreeSpellUses[menuConfig.spell.name] !== undefined) {
            remainingFreeUses = playerConfigsClone.currentStatus.remainingFreeSpellUses[menuConfig.spell.name];
        } else {
            // We have all the free uses remaining.
            remainingFreeUses = menuConfig.spell.freeUses;
        }
    }

    const metamagicOptions = getAllSelectedMetamagicOptions(playerConfigs);

    let spellcastingLevel = 0
    let spellSlotsRemainingForSlotLevel = 0
    let pactSlotsRemaining = 0;
    let pactSlotCastLevel = 0;
    let slotLevelPropertyPath = undefined;
    let haveSpellSlotsForNextLevel = false;
    if (menuConfig.spell.level) {
        const pactSlotLevel = getPactSlotLevel(playerConfigs);
        if (pactSlotLevel > 0) {
            const pactSlotsForEachLevel = getCollection("pactslots");
            const pactSlotsForThisLevel = pactSlotsForEachLevel[pactSlotLevel - 1];
            pactSlotCastLevel = pactSlotsForThisLevel.slotLevel;
            if (playerConfigs.currentStatus && playerConfigs.currentStatus.remainingPactSlots || playerConfigs.currentStatus.remainingPactSlots === 0) {
                pactSlotsRemaining = playerConfigs.currentStatus.remainingPactSlots;
            } else {      
                pactSlotsRemaining = pactSlotsForThisLevel.pactSlots;
            }
        }

        spellcastingLevel = getSpellcastingLevel(playerConfigs);
        if (spellcastingLevel > 0) {
            const spellSlotsForEachLevel = getCollection("spellslots");
            const spellcastingIndex = spellcastingLevel - 1;
            const allSpellSlotsForThisLevel = spellSlotsForEachLevel[spellcastingIndex];
            slotLevelPropertyPath = "slotLevel" + menuConfig.useSpellSlotLevel;
            haveSpellSlotsForNextLevel = allSpellSlotsForThisLevel["slotLevel" + (menuConfig.useSpellSlotLevel + 1)];
            if (playerConfigsClone.currentStatus && playerConfigsClone.currentStatus.remainingSpellSlots && playerConfigsClone.currentStatus.remainingSpellSlots[slotLevelPropertyPath] !== undefined) {
                spellSlotsRemainingForSlotLevel = playerConfigsClone.currentStatus.remainingSpellSlots[slotLevelPropertyPath];
            } else {
                // We have all the slots remaining.
                spellSlotsRemainingForSlotLevel = allSpellSlotsForThisLevel[slotLevelPropertyPath];
            }
        }
    }

    // Now do any modifications based on their current configuration of this menu.
    let canCastSpell = false;
    if (menuConfig.useFreeUse || menuConfig.useRitual || menuConfig.usePactSlot) {
        // If using as a ritual or free use, level the spell down to its normal level.
        menuConfig.useSpellSlotLevel = menuConfig.spell.level;

        if (menuConfig.useRitual) {
            canCastSpell = true;
        }

        if (menuConfig.useFreeUse) {
            // Make sure we have uses remaining.
            if (remainingFreeUses > 0) {
                // This is a free use. Stage it to add that to the current status when we hit 'cast'.
                canCastSpell = true;
                if (playerConfigsClone.currentStatus.remainingFreeSpellUses) {
                    playerConfigsClone.currentStatus.remainingFreeSpellUses = {...playerConfigsClone.currentStatus.remainingFreeSpellUses};
                } else {
                    playerConfigsClone.currentStatus.remainingFreeSpellUses = {};
                }

                if (playerConfigsClone.currentStatus.remainingFreeSpellUses[menuConfig.spell.name]) {
                    playerConfigsClone.currentStatus.remainingFreeSpellUses[menuConfig.spell.name] = {...playerConfigsClone.currentStatus.remainingFreeSpellUses[menuConfig.spell.name]};
                } else {
                    playerConfigsClone.currentStatus.remainingFreeSpellUses[menuConfig.spell.name] = {};
                }

                playerConfigsClone.currentStatus.remainingFreeSpellUses[menuConfig.spell.name] = remainingFreeUses - 1;
            }
        }

        if (menuConfig.usePactSlot) {
            if (pactSlotsRemaining > 0) {
                // If using as a pact slot, use the pact slot level.
                menuConfig.useSpellSlotLevel = pactSlotCastLevel;
                canCastSpell = true;
                playerConfigsClone.currentStatus.remainingPactSlots = pactSlotsRemaining - 1;
            }
        }
    } else {
        if (menuConfig.spell.level) {
            if (spellSlotsRemainingForSlotLevel > 0) {
                // We have any slots for the level we are casting it at.
                canCastSpell = true;
                if (playerConfigsClone.currentStatus.remainingSpellSlots) {
                    playerConfigsClone.currentStatus.remainingSpellSlots = {...playerConfigsClone.currentStatus.remainingSpellSlots};
                } else {
                    playerConfigsClone.currentStatus.remainingSpellSlots = {};
                }
        
                if (playerConfigsClone.currentStatus.remainingSpellSlots[slotLevelPropertyPath]) {
                    playerConfigsClone.currentStatus.remainingSpellSlots[slotLevelPropertyPath] = {...playerConfigsClone.currentStatus.remainingSpellSlots[slotLevelPropertyPath]};
                } else {
                    playerConfigsClone.currentStatus.remainingSpellSlots[slotLevelPropertyPath] = {};
                }

                playerConfigsClone.currentStatus.remainingSpellSlots[slotLevelPropertyPath] = spellSlotsRemainingForSlotLevel - 1;
            }

        } else {
            // This is a cantrip.
            canCastSpell = true;
        }
    }

    const additionalSpellcastingConditions = calculateAspectCollection(playerConfigs, "additionalSpellcastingConditions");
    if (!additionalSpellcastingConditions) {
        canCastSpell = false;
    }

    // Create config for the spell component.
    const data = {};
    data.userInput = menuConfig.userInput;

    if (menuConfig.spell.freeUses) {
        data.freeUses = remainingFreeUses;
    }

    if (menuConfig.useSpellSlotLevel) {
        data.castAtLevel = menuConfig.useSpellSlotLevel;
    }

    if (menuConfig.spellSlotLevelIncrease) {
        if (!data.castAtLevel) {
            data.castAtLevel = menuConfig.spell.level;
        }

        data.castAtLevel += menuConfig.spellSlotLevelIncrease;
    }

    if (menuConfig.additionalEffects) {
        data.additionalEffects = menuConfig.additionalEffects;
    }

    let spellUserInput = getAdditionalSpellcastingUserInputs(playerConfigsClone);
    if (menuConfig.spell.userInput) {
        spellUserInput = [...spellUserInput, ...menuConfig.spell.userInput];
    }

    if (spellUserInput && spellUserInput.some(ui => ui.type === "magicBullets")) {
        const magicBulletsInput = spellUserInput.find(ui => ui.type === "magicBullets");
        const gunToUseString = menuConfig.userInput[magicBulletsInput.name];
        if (!gunToUseString) {
            canCastSpell = false;
        }
    }

    return (<>
        <div className="spellMenuWrapperDiv">
            <SpellPageComponent spell={menuConfig.spell} data={data} playerConfigs={playerConfigs} copyLinkToSpell={menuConfig.copyLinkToSpell} setCenterScreenMenu={setCenterScreenMenu} addToMenuStack={() => { addToMenuStack({ menuType: "SpellMenu", menuConfig }); } }></SpellPageComponent>
        </div>
        <div style={{display: (menuConfig.spell.level || metamagicOptions.length > 0 || (spellUserInput && spellUserInput.length > 0) ? "block" : "none")}} className="centerMenuSeperator"></div>
        <UserInputsComponent playerConfigs={playerConfigsClone} menuConfig={menuConfig} data={data} menuStateChangeHandler={menuStateChangeHandler} userInputConfig={spellUserInput}></UserInputsComponent>
        <MetamagicComponent playerConfigs={playerConfigsClone} metamagicOptions={metamagicOptions} menuConfig={menuConfig} menuStateChangeHandler={menuStateChangeHandler} addToMenuStack={addToMenuStack} setCenterScreenMenu={setCenterScreenMenu}></MetamagicComponent>
        <UseSpellSlotComponent spellcastingLevel={spellcastingLevel} minSpellLevel={menuConfig.spell.level} spellSlotsRemainingForSlotLevel={spellSlotsRemainingForSlotLevel} haveSpellSlotsForNextLevel={haveSpellSlotsForNextLevel} pactSlotsRemaining={pactSlotsRemaining} pactSlotCastLevel={pactSlotCastLevel} hasFreeUses={menuConfig.spell.freeUses} remainingFreeUses={remainingFreeUses} isRitual={isRitual} menuConfig={menuConfig} menuStateChangeHandler={menuStateChangeHandler}></UseSpellSlotComponent>
        <UseOnSelfComponent newPlayerConfigs={playerConfigsClone} oldPlayerConfigs={playerConfigs} menuConfig={menuConfig} menuStateChangeHandler={menuStateChangeHandler}></UseOnSelfComponent>
        <div className="centerMenuSeperator"></div>
        <div className="spellMenuHorizontal">
            <RetroButton text={"Cast Spell"} onClickHandler={() => {castSpellClicked(sessionId, playerConfigs, playerConfigsClone, spellUserInput, menuConfig, inputChangeHandler, setCenterScreenMenu)}} showTriangle={false} disabled={!canCastSpell} buttonSound={getSpellSound(menuConfig, spellUserInput)}></RetroButton>
            <RetroButton text={"Cancel"} onClickHandler={() => { setCenterScreenMenu({ show: false, menuType: undefined, data: undefined }) }} showTriangle={false} disabled={false}></RetroButton>
        </div>
    </>);
}

function castSpellClicked(sessionId, playerConfigs, playerConfigsClone, spellUserInput, menuConfig, inputChangeHandler, setCenterScreenMenu) {
    // If any hit dice are expended, put them on the new player configs.
    if (menuConfig.remainingHitDice) {
        playerConfigsClone.currentStatus.remainingHitDice = menuConfig.remainingHitDice;
    }

    if (menuConfig.additionalEffects && menuConfig.additionalEffects.length > 0) {
        const metamagicMap = getNameDictionaryForCollection("metamagic");
        let metamagicPointsConsumed = 0;
        for (let additionalEffect of menuConfig.additionalEffects) {
            if (additionalEffect.type === "metamagic") {
                const dndMetamagic = metamagicMap[additionalEffect.name];
                metamagicPointsConsumed = dndMetamagic.cost;
            }
        }

        if (metamagicPointsConsumed > 0) {
            const sorceryPoints = findResourceFromAllResources(playerConfigsClone, "sorceryPoints");
            SetRemainingUsesForResource(playerConfigsClone, playerConfigsClone.currentStatus, sorceryPoints, sorceryPoints.remainingUses - metamagicPointsConsumed);
        }
    }

    if (spellUserInput && spellUserInput.some(ui => ui.type === "magicBullets")) {
        const magicBulletsInput = spellUserInput.find(ui => ui.type === "magicBullets");
        const gunToUseString = menuConfig.userInput[magicBulletsInput.name];

        const heldItems = GetHeldItemsWithPlayerItem(playerConfigs.items);
        const gunsWithMagicBullets = heldItems.filter(heldItem => heldItem.dndItem.type === "Weapon" && heldItem.dndItem.tags && heldItem.dndItem.tags.includes("Firearm") && heldItem.playerItem.bullets && heldItem.playerItem.bullets.length && ((heldItem.dndItem.properties && heldItem.dndItem.properties.includes("Bullet-Selection")) ? (heldItem.playerItem.bullets.some(bullet => bullet.type === "focus")) : (heldItem.playerItem.bullets[0].type === "focus")));

        const indexOfDash = gunToUseString.indexOf('-');
        const numberOfGunString = gunToUseString.substring(0, indexOfDash);
        const numberOfGun = parseInt(numberOfGunString);
        const indexOfGun = numberOfGun - 1;
        const selectedGun = gunsWithMagicBullets[indexOfGun];

        const newBullets = [...selectedGun.playerItem.bullets];
        const indexToRemove = newBullets.findIndex(x => x.type === "focus");
        newBullets.splice(indexToRemove, 1);

        deepCloneToMakeChange(playerConfigsClone, selectedGun.pathToItem + ".bullets", newBullets);
    }

    tryAddOwnActiveEffectOnSelf(sessionId, playerConfigsClone, menuConfig, setCenterScreenMenu, () => {
        inputChangeHandler(playerConfigs, "", playerConfigsClone);
        setCenterScreenMenu({ show: false, menuType: undefined, data: undefined });
    });
}

function getSpellSound(menuConfig, spellUserInput) {
    if (menuConfig.spell?.name === "Fireball") {
        const fireballSoundNumber = Math.floor(Math.random() * 5) + 1;
        const fireballSoundToPlay = "fireballaudio" + fireballSoundNumber;
        return fireballSoundToPlay;
    }

    if (spellUserInput && spellUserInput.some(ui => ui.type === "magicBullets")) {
        return "magicgunaudio";
    }

    if (menuConfig.usingOnSelf) {
        return "restoreaudio";
    }

    return "castspellaudio";
}