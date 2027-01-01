import React from 'react';
import './WeaponsAndDamageCantrips.css';
import { getCollection, getNameDictionaryForCollection } from '../../Collections';
import { addLeadingPlusIfNumericAndPositive } from '../../SharedFunctions/Utils';
import { calculateAttackRollForAttackRollType, calculateOtherSpellAspectAsDiceObject, calculateSpellSaveDC, calculateUnarmedAttackBonus, calculateUnarmedAttackDC, calculateUnarmedDamageAsDiceObject, calculateWeaponAttackBonus, calculateWeaponDamageAsDiceObject, convertDiceRollIntoDamage, convertUnarmedDiceRollIntoDamage, getAllSpellcastingFeatures, getAllSpells, performBooleanCalculation } from '../../SharedFunctions/TabletopMathFunctions';
import { GetEquippedItemsWithIndexAndPaths, GetOpenHands } from '../../SharedFunctions/EquipmentFunctions';
import { RetroButton } from '../SimpleComponents/RetroButton';
import { playAudio } from '../../SharedFunctions/AudioFunctions';

const rows = [
    {
        name: "Name",
        calculateUnarmedStrikeValue: (playerConfigs, unarmedStrike) => {
            return unarmedStrike.name;
        },
        calculateWeaponValue: (playerConfigs, playerItem, weapon, isThrown, weaponAttackCantrip) => {
            return (weaponAttackCantrip ? weaponAttackCantrip.name + " - " : "") + (playerItem.customName ?? weapon.name) + (isThrown ? " (Thrown)" : "");
        },
        calculateCantripValue: (playerConfigs, dndCantrip) => {
            return dndCantrip.name;
        },
        addClass: "firstCol",
        clickAction: "Inspect",
    },
    {
        name: "Atk/DC",
        calculateUnarmedStrikeValue: (playerConfigs, unarmedStrike) => {
            if (unarmedStrike.challengeType.includes("savingThrow")) {
                const unarmedAttackDC = calculateUnarmedAttackDC(playerConfigs);
                return "DC" + unarmedAttackDC.dc;
            } else {
                const attack = calculateUnarmedAttackBonus(playerConfigs);
                return addLeadingPlusIfNumericAndPositive(attack.amount);
            }
        },
        calculateWeaponValue: (playerConfigs, playerItem, weapon, isThrown, weaponAttackCantrip) => {
            const attack = calculateWeaponAttackBonus(playerConfigs, weapon, isThrown, weaponAttackCantrip ? [{ type: "spell", name: weaponAttackCantrip.name, path: "weaponAttack" }] : []);
            return addLeadingPlusIfNumericAndPositive(attack.amount);
        },
        calculateCantripValue: (playerConfigs, dndCantrip) => {
            if (dndCantrip.challengeType.includes("savingThrow")) {
                const spellSave = calculateSpellSaveDC(playerConfigs, [], dndCantrip, true, 0);
                return "DC" + spellSave.dc;
            } else {
                const attack = calculateAttackRollForAttackRollType(playerConfigs, [], dndCantrip, true, 0, dndCantrip.attackRollType);
                return addLeadingPlusIfNumericAndPositive(attack.amount);
            }
        },
        clickAction: "Inspect",
    },
    {
        name: "Damage",
        calculateUnarmedStrikeValue: (playerConfigs, unarmedStrike) => {
            if (unarmedStrike.type.includes("damage")) {
                const amount = calculateUnarmedDamageAsDiceObject(playerConfigs);
                return amount;
            } else {
                return undefined;
            }
        },
        calculateWeaponValue: (playerConfigs, playerItem, weapon, isThrown, weaponAttackCantrip) => {
            const amount = calculateWeaponDamageAsDiceObject(playerConfigs, weapon, isThrown, false, false, weaponAttackCantrip ? [{ type: "spell", name: weaponAttackCantrip.name, path: "weaponAttack" }] : []);
            return amount;
        },
        calculateCantripValue: (playerConfigs, dndCantrip) => {
            const amount = calculateOtherSpellAspectAsDiceObject(playerConfigs, dndCantrip, 0, "damage", "spellDamageBonus", []);
            return amount;
        },
        convertFromDiceRollUnarmed: (diceObject) => {
            if (diceObject) {
                return convertUnarmedDiceRollIntoDamage(diceObject);
            }
            return "";
        },
        convertFromDiceRollWeapon: (diceObject) => {
            return convertDiceRollIntoDamage(diceObject);;
        },
        convertFromDiceRollCantrip: (diceObject) => {
            return convertDiceRollIntoDamage(diceObject);
        },
        addClass: "lastCol",
        clickAction: "RollForDamage",
    },
];

export function WeaponsAndDamageCantrips({playerConfigs, setCenterScreenMenu}) {
    const itemName2Item = getNameDictionaryForCollection("items");

    const weaponOrDamageCantripRows = [];
    for (let row of rows) {
        weaponOrDamageCantripRows.push(<div className={row.addClass}>{row.name}</div>)
    }

    // Check weapons
    let hasWeapons = processAllWeapons(playerConfigs, itemName2Item, undefined, weaponOrDamageCantripRows, setCenterScreenMenu);

    // Check Cantrips
    let hasDamageCantrips = false;
    const spellcastingFeatures = getAllSpellcastingFeatures(playerConfigs);
    const allPlayerSpells = getAllSpells(playerConfigs, spellcastingFeatures);
    for (let spell of allPlayerSpells) {
        if (!spell.level) {
            hasDamageCantrips = pushCantripRowIfDamage(playerConfigs, weaponOrDamageCantripRows, itemName2Item, spell, setCenterScreenMenu) || hasDamageCantrips;
        }
    }

    const openHands = GetOpenHands(playerConfigs, playerConfigs.items);
    const hasAtLeastOneOpenHand = openHands > 0;
    // Check unarmed strikes.
    const unarmedStrikes = getCollection("unarmed");
    for (let unarmedStrike of unarmedStrikes) {
        // Grappling requires an open hand.
        if (unarmedStrike.name !== "Unarmed Strike: Grapple" || hasAtLeastOneOpenHand) {
            hasWeapons = true;
            for (let row of rows) {
                const rowValue = row.calculateUnarmedStrikeValue(playerConfigs, unarmedStrike);
                let rowString = rowValue;
                if (row.convertFromDiceRollUnarmed) {
                    rowString = row.convertFromDiceRollUnarmed(rowValue);
                }
                weaponOrDamageCantripRows.push(<div onClick={() => openMenuForUnarmedStrike(playerConfigs, row.clickAction, rowValue, unarmedStrike, setCenterScreenMenu)} className={row.addClass ? "weaponOrDamageCantripRow " + row.addClass : "weaponOrDamageCantripRow"}>{rowString}</div>)
            }
        }
    }

    return (
        <>
            <div className='outerWeaponOrDamageCantrip pixel-corners'>
                <div className='weaponOrDamageCantripTitle'>{hasWeapons && !hasDamageCantrips ? "Weapons" : (!hasWeapons && hasDamageCantrips ? "Damage Cantrips" : (!hasWeapons && !hasDamageCantrips ? "No Weapons + Damage Cantrips" : "Weapons + Damage Cantrips"))}</div>
                <div style={{display: (hasWeapons || hasDamageCantrips ? "grid" : "none")}} className='weaponOrDamageCantripGrid'>{weaponOrDamageCantripRows}</div>
                <div className='weaponOrDamageCantripManageEquipment'><RetroButton text={"Manage Held Equipment"} onClickHandler={() => {
                    setCenterScreenMenu({ show: true, menuType: "ManageHeldEquipmentMenu" });
                }} showTriangle={false} disabled={false} buttonSound={"menuaudio"}></RetroButton></div>
            </div>
        </>
    )
}

function pushCantripRowIfDamage(playerConfigs, weaponOrDamageCantripRows, itemName2Item, dndcantrip, setCenterScreenMenu) {
    if (dndcantrip.type && (dndcantrip.type.includes("damage") || dndcantrip.type.includes("weaponAttack"))) {
        if (dndcantrip.type.includes("weaponAttack")) {
            processAllWeapons(playerConfigs, itemName2Item, dndcantrip, weaponOrDamageCantripRows, setCenterScreenMenu);
        } else {
            for (let row of rows) {
                const rowValue = row.calculateCantripValue(playerConfigs, dndcantrip);
                let rowString = rowValue;
                if (row.convertFromDiceRollCantrip) {
                    rowString = row.convertFromDiceRollCantrip(rowValue);
                }
                weaponOrDamageCantripRows.push(<div onClick={() => openMenuForSpell(playerConfigs, row.clickAction, rowValue, dndcantrip, setCenterScreenMenu)} className={row.addClass ? "weaponOrDamageCantripRow " + row.addClass : "weaponOrDamageCantripRow"}>{rowString}</div>)
            }
            return true;
        }
    }
    return false;
}

function processAllWeapons(playerConfigs, itemName2Item, weaponAttackCantrip, weaponOrDamageCantripRows, setCenterScreenMenu) {
    // Check weapons
    let hasWeapons = false;
    
    for (let itemWithIndexAndPath of GetEquippedItemsWithIndexAndPaths(playerConfigs.items)) {
        const dndItem = itemWithIndexAndPath.item;
        if (dndItem.type === "Weapon") {

            if (weaponAttackCantrip?.weaponAttack?.conditions) {
                const conditionMet = performBooleanCalculation(playerConfigs, weaponAttackCantrip?.weaponAttack?.conditions, { weapon: dndItem });
                if (!conditionMet) {
                    // This weapon isn't valid for the cantrip. Skip it.
                    continue;
                }
            }

            hasWeapons = true;

            // Weapons that are "Ranged" and "Thrown" are thrown only. That is the only group that we do not do the non-thrown calculation for.
            if (!(dndItem.weaponRange == "Ranged" && dndItem.properties.includes("Thrown"))) {
                for (let row of rows) {
                    const rowValue = row.calculateWeaponValue(playerConfigs, itemWithIndexAndPath.playerItem, dndItem, false, weaponAttackCantrip);
                    let rowString = rowValue;
                    if (row.convertFromDiceRollWeapon) {
                        rowString = row.convertFromDiceRollWeapon(rowValue);
                    }
                    weaponOrDamageCantripRows.push(<div onClick={() => openMenuForItem(playerConfigs, row.clickAction, rowValue, dndItem, weaponAttackCantrip, itemWithIndexAndPath.index, itemWithIndexAndPath.pathToItem, setCenterScreenMenu)} className={row.addClass ? "weaponOrDamageCantripRow " + row.addClass : "weaponOrDamageCantripRow"}>{rowString}</div>)
                }
            }

            // If the Weapon is thrown, we do a different calculation for it because the numbers could come out differently based on Fighting Style and other aspects.
            if (dndItem.properties.includes("Thrown")) {
                for (let row of rows) {
                    const rowValue = row.calculateWeaponValue(playerConfigs, itemWithIndexAndPath.playerItem, dndItem, true, weaponAttackCantrip);
                    let rowString = rowValue;
                    if (row.convertFromDiceRollWeapon) {
                        rowString = row.convertFromDiceRollWeapon(rowValue);
                    }
                    weaponOrDamageCantripRows.push(<div onClick={() => openMenuForItem(playerConfigs, row.clickAction, rowValue, dndItem, weaponAttackCantrip, itemWithIndexAndPath.index, itemWithIndexAndPath.pathToItem, setCenterScreenMenu)} className={row.addClass ? "weaponOrDamageCantripRow " + row.addClass : "weaponOrDamageCantripRow"}>{rowString}</div>)
                }
            }
        }
    }
    return hasWeapons;
}

function openMenuForSpell(playerConfigs, menuType, rowValue, dndcantrip, setCenterScreenMenu) {
    switch (menuType) {
        case "Inspect":
            playAudio("menuaudio");
            setCenterScreenMenu({ show: true, menuType: "SpellMenu", data: { menuTitle: dndcantrip.name, spell: dndcantrip } });
            break;
        case "RollForDamage":
            playAudio("dicerollstartaudio");
            setCenterScreenMenu({ show: true, menuType: "DiceRollerMenu", data: { menuTitle: "Roll for Damage!", actionType: "Spell", playerConfigs, rollTitle: dndcantrip.name, diceObject: rowValue } });
            break;
    }
}

function openMenuForItem(playerConfigs, menuType, rowValue, dndItem, weaponAttackCantrip, itemIndex, pathToProperty, setCenterScreenMenu) {
    switch (menuType) {
        case "Inspect":
            playAudio("menuaudio");
            setCenterScreenMenu({ show: true, menuType: "ItemMenu", data: { menuTitle: dndItem.name, item: dndItem, itemIndex: itemIndex, pathToProperty: pathToProperty, additionalEffects: (weaponAttackCantrip ? [{ type: "spell", name: weaponAttackCantrip.name, path: "weaponAttack" }] : []) } });
            break;
        case "RollForDamage":
            playAudio("dicerollstartaudio");
            setCenterScreenMenu({ show: true, menuType: "DiceRollerMenu", data: { menuTitle: "Roll for Damage!", actionType: "Attack", playerConfigs, rollTitle: dndItem.name, diceObject: rowValue } });
            break;
    }
    
}

function openMenuForUnarmedStrike(playerConfigs, menuType, rowValue, dndUnarmedStrike, setCenterScreenMenu) {
    switch (menuType) {
        case "Inspect":
            playAudio("menuaudio");
            setCenterScreenMenu({ show: true, menuType: "UnarmedStrikeMenu", data: { menuTitle: dndUnarmedStrike.name, unarmedStrike: dndUnarmedStrike } });
            break;
        case "RollForDamage":
            playAudio("dicerollstartaudio");
            setCenterScreenMenu({ show: true, menuType: "DiceRollerMenu", data: { menuTitle: "Roll for Damage!", actionType: "Attack", playerConfigs, rollTitle: dndUnarmedStrike.name, diceObject: rowValue } });
            break;
    }
}