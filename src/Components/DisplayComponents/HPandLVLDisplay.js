import React from "react";
import './HPandLVLDisplay.css';
import { calculateHPMax } from "../../SharedFunctions/TabletopMathFunctions";
import { CheckIfPlayerDead, SetPlayerRevived } from "../../SharedFunctions/DeathFunctions";
import { calculateCurrentHp } from "../../SharedFunctions/HPFunctions";
import { playAudio, playLoopingAudio, stopLoopingAudio } from "../../SharedFunctions/AudioFunctions";

export function HPandLVLDisplay({playerConfigs, inputChangeHandler = undefined, setCenterScreenMenu = undefined, playLowHpAudio}) {
    const level = playerConfigs.level;
    const hpMax = calculateHPMax(playerConfigs);
    const currentHp = calculateCurrentHp(playerConfigs, hpMax);
    const tempHp = playerConfigs.currentStatus.tempHp ?? 0;

    const percentHpRemaining = currentHp > hpMax ? 100 : (currentHp / hpMax) * 100;

    const percentTempHp = tempHp > hpMax ? 100 : (tempHp / hpMax) * 100;

    const isDead = CheckIfPlayerDead(playerConfigs);

    controlLowHpSound(playLowHpAudio, percentHpRemaining);

    return <>
        <div className="hp-corners" onClick={() => {
            if (setCenterScreenMenu) {
                playAudio("menuaudio");
                if (isDead) {
                    if (inputChangeHandler) {
                        showReviveMenu(playerConfigs, inputChangeHandler, setCenterScreenMenu);
                    }
                    
                } else {
                    setCenterScreenMenu({ show: true, menuType: "HealthMenu", data: undefined });
                }
            }
        }}>
            <div className={"healthWrapper"}>
                <div className={isDead ? "leveltextbold" : ""}>{isDead ? "DEAD" : "LVL" + level}</div>
                <div className="healthBar">
                    <div>HP:</div>
                    <div className="healthBarValue hp-bar-corners">
                        <div className={"healthBarFill" + (percentHpRemaining <= 50 ? (percentHpRemaining <= 20 ? " healthBarCritical" : " healthBarBloodied") : "")} style={{width: (percentHpRemaining + "%")}}></div>
                        <div className={"tempHp"} style={{width: (percentTempHp + "%")}}></div>
                    </div>
                </div>
                <div>{currentHp}{tempHp > 0 ? "(+" + tempHp + ")" : ""} / {hpMax}</div>
            </div>
        </div>
    </>
}

async function controlLowHpSound(playLowHpAudio, percentHpRemaining) {
    if (percentHpRemaining <= 20 && percentHpRemaining !== 0) {
        if (playLowHpAudio) {
            playLoopingAudio("lowhpaudio")
        }
    } else {
        stopLoopingAudio("lowhpaudio");
    }
}

function showReviveMenu(playerConfigs, inputChangeHandler, setCenterScreenMenu) {
    setCenterScreenMenu({ show: true, menuType: "ConfirmationMenu", data: { 
                            menuTitle: "Revive", menuText: "Would you like to Revive?", 
                            buttons: [
                                {
                                    text: "Yes",
                                    sound: "reviveaudio",
                                    onClick: () => {
                                        const playerConfigsClone = {...playerConfigs};
                                        SetPlayerRevived(playerConfigsClone);
                                        inputChangeHandler(playerConfigs, "currentStatus", playerConfigsClone.currentStatus);
                                        setCenterScreenMenu({ show: false, menuType: undefined, data: undefined });
                                    }
                                },
                                {
                                    text: "No",
                                    onClick: () => {}
                                }
                            ] 
                        } });
}