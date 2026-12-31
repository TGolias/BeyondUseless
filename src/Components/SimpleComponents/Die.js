import React from "react";
import "./Die.css"

export function Die({ numberOfSides, isCurrentlySelected, diceElementRef }) {
    return (
        <>
            <div ref={diceElementRef} className="dieComponentWrapper">{"?"}</div>
        </>
    )
}
