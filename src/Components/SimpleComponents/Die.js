import React from "react";
import "./Die.css"

const downTriangleUnicode = '\u25BC';

export function Die({ numberOfSides, isCurrentlySelected, diceElementRef, onClickHandler }) {
    return (
        <>
            <div className="dieComponentWrapper">
                <div className="dieComponentLabel">d{numberOfSides}</div>
                <div ref={diceElementRef} className="dieComponentBlock" onClick={onClickHandler}>{"?"}</div>
                <div className={isCurrentlySelected ? "dieComponentArrow dieComponentShowArrow" : "dieComponentArrow"}>{downTriangleUnicode}</div>
            </div>
        </>
    )
}
