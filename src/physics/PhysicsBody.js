class PhysicsBody {
    constructor(transformNode, motionType, startAsleep, havokPlugin){
        this._pluginData = undefined;
        this._physicsPlugin = havokPlugin;

        this._collisionCBEnabled = false;
        this._collisionEndedCBEnabled = false;

        this.transformNode = transformNode;

        this.startAsleep = startAsleep;
        this.disableSync = motionType == PhysicsMotionType.STATIC
        this.disablePreStep = false;

        this._physicsPlugin.initBody(this, motionType, this.transformNode.getWorldPosition(), this.transformNode.getWorldRotation());

        this.transformNode.physicsBody = this;

        this._nodeDisposeObserver = this.transformNode.onDisposeObservable.addListener(((node) => {
            this.dispose();
        }).bind(this));
    }

    dispose(){

    }
}