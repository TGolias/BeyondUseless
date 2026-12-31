import React from "react";
import "./Die.css"

export function Die({ numberOfSides, isCurrentlySelected, diceElementRef, onClickHandler }) {
    return (
        <>
            <div ref={diceElementRef} className="dieComponentWrapper" onClick={onClickHandler}>{"?"}</div>
        </>
    )
}
