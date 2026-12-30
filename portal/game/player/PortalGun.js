class PortalGun {
    constructor(engine, player){
        this.player = player;
        this.engine = engine;

        this.orangePortal = null;
        this.bluePortal = null;

        this.portalValidWidth = PortalEntity.width;
        this.portalValidHeight = PortalEntity.height;
        this.validationSurfaceStandoff = 0.5;
        this.validationRadialStandoff = 0.02;
        this.validationStandoffBuffer = 0.5;
        this.validationRayLengths = this.validationSurfaceStandoff + this.validationStandoffBuffer;
        this.validationCornerScale = [0.42, 0.4];
        this.validationEdgeSeekDepth = 0.1;

        this.validationPositions = [
            glMatrix.vec3.fromValues(this.portalValidWidth / 2, 0, 0),
            glMatrix.vec3.fromValues(-this.portalValidWidth / 2, 0, 0),
            glMatrix.vec3.fromValues(0, 0, this.portalValidHeight / 2),
            glMatrix.vec3.fromValues(0, 0, -this.portalValidHeight / 2),
            glMatrix.vec3.fromValues(this.portalValidWidth *this.validationCornerScale[0], 0, this.portalValidHeight *this.validationCornerScale[1]),
            glMatrix.vec3.fromValues(-this.portalValidWidth *this.validationCornerScale[0], 0, this.portalValidHeight *this.validationCornerScale[1]),
            glMatrix.vec3.fromValues(this.portalValidWidth *this.validationCornerScale[0], 0, -this.portalValidHeight *this.validationCornerScale[1]),
            glMatrix.vec3.fromValues(-this.portalValidWidth *this.validationCornerScale[0], 0, -this.portalValidHeight *this.validationCornerScale[1]),
        ]
        this.validationRays = []

        for(let position of this.validationPositions){
            let raySet = {};
            //Radial
            raySet.radial = {
                origin: new BABYLON.Vector3(0, this.validationRadialStandoff, 0),
                direction: position.add(new BABYLON.Vector3(0, this.validationRadialStandoff, 0))
            };
            //Surface
            raySet.surface = {
                origin: position.add(new BABYLON.Vector3(0, this.validationSurfaceStandoff, 0)),
                direction: new BABYLON.Vector3(0, -this.validationSurfaceStandoff*2, 0)
            };
            //Edge seek
            raySet.edge_seek = {
                origin: position.add(new BABYLON.Vector3(0, -this.validationEdgeSeekDepth, 0)),
                direction: position.scale(-1).add(new BABYLON.Vector3(0, -this.validationEdgeSeekDepth, 0)),
            };
            this.validationRays.push(raySet);
        }
    }
}