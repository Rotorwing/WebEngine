class ButtonEntity extends EntityBase {
    static fileName = "buttonMesh";
    static rootName = "Button Base_r1";

    static maxDepressionPosition = 0.22;
    static maxExtensionPosition = 0.33;
    static triggerThreshold = 0.30;

    static onload(){
        
    }


    constructor(engine, initPhysics=true){
        super(engine, initPhysics);
        this.pressedEvent = new Listenable();
        this.releasedEvent = new Listenable();

        this.wasPressed = false;

        this.baseCollider = null;
        this.buttonPart = null;

        for(let child of this.root.children){
            if(child.name.includes("Collider")){
                this.baseCollider = child;
            }
            if(child.name.includes("Button Surface")){
                this.buttonPart = child;
            }
        }
        
        engine.onBeforeRender.addListener(()=>{
            this._update();
        });
    }

    _update(){
        const isPressed = this.isPressed();
        if(isPressed && !this.wasPressed){
            // Button was just pressed
            this.pressedEvent.trigger();
        }else if(!isPressed && this.wasPressed){
            // Button was just released
            this.releasedEvent.trigger();
        }
        this.wasPressed = isPressed;
    }

    isPressed(){
        if(!this.root.buttonPart) return false;
        const currentPos = this.root.buttonPart.position.y;
        return currentPos <= ButtonEntity.triggerThreshold;
    }
}