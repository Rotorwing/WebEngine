class PortalEngine extends WebEngine {
    constructor(canvas){
        super(canvas);

        /** @type {[PortalEntity]} */
        this.portals = [];
        this.portalStencilReference = 0;

        // this.deferredRenderDescriptor.depthStencilAttachment = {

        //     depthLoadOp: 'load',
        //     depthStoreOp: 'store',

        //     stencilLoadOp: "load",   // Keep existing stencil mask
        //     stencilStoreOp: 'discard', //"store",
            
        //     stencilFront: {
        //         compare: 'equal',
        //         passOp: 'keep',
        //         depthFailOp: 'keep',
        //         failOp: 'keep',
        //     },
        //     stencilReadOnly: false,
        // }
        this.portalMaskRenderDescriptor = {
            label: "PortalMaskRenderDescriptor",
            colorAttachments: [
            ],
            depthStencilAttachment: {
                view: undefined,
                // depthClearValue: 1,
                depthLoadOp: 'load',
                depthStoreOp: 'store',

                stencilLoadOp: "load",   // Keep existing stencil mask
                stencilStoreOp: 'discard', //"store",
                
            },
        };

        this.deferredRenderDescriptor.depthStencilAttachment = {
            view: undefined,
            depthClearValue: 1,
            depthLoadOp: 'clear',
            depthStoreOp: 'store',

            stencilFront: {
                compare: 'equal',
                failOp: 'keep',
                depthFailOp: 'keep', // depth test fails aka volume extends past mesh
                passOp: 'keep',
            },
            stencilBack: {
                compare: 'equal',
                failOp: 'keep',
                depthFailOp: 'keep', // depth test fails aka volume extends past mesh
                passOp: 'keep',
            },


            stencilReadOnly: true,
        };
        this.forwardRenderDescriptor.depthStencilAttachment = {
            view: undefined,
            // depthClearValue: 1,
            depthLoadOp: 'load',
            depthStoreOp: 'store',

            stencilFront: {
                compare: 'equal',
                failOp: 'keep',
                depthFailOp: 'keep', // depth test fails aka volume extends past mesh
                passOp: 'keep',
            },
            stencilBack: {
                compare: 'equal',
                failOp: 'keep',
                depthFailOp: 'keep', // depth test fails aka volume extends past mesh
                passOp: 'keep',
            },


            stencilReadOnly: true,
        };

        this.portalDebugEffect;
        this.portalClearEffect;
    }

    _setupEffects(){
        super._setupEffects();
        this.portalDebugEffect = new PortalDebugEffect("portalDebug", this);
        this.portalDebugEffect.setup(this.deferredRenderTargets[WebEngine.EFFECT_PING], this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D]);

        this.portalClearEffect = new PortalClearEffect("portalDebug", this);
        this.portalClearEffect.setup(this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D]);
    }
    _updateRenderTargetViews(){
        super._updateRenderTargetViews();
        this.portalMaskRenderDescriptor.depthStencilAttachment.view = this.deferredRenderTargets[WebEngine.DEFERRED_TARGET_D].view;
    }

    addPortal(portal){
        this.portals.push(portal);
        // this.addMesh(portal.portalMask);
    }

    _bindSceneData(passEncoder){
        // Bind the global data buffer to the pipeline
        passEncoder.setBindGroup(0, this.sceneBindGroup);
        passEncoder.setStencilReference(this.portalStencilReference);
    }

    render(){
        if(this.resizeFreeze){
            return;
        }
        if(this.physicsEnabled){
            this._updatePhysics();
        }

        this.onBeforeRender.trigger();

        this._updateGlobalUniforms();
        // this._updateRenderTargetViews();

        // const colorTexture = this._context.getCurrentTexture();
        // renderPassDescriptor.colorAttachments[3].view = colorTexture.createView();

        const commandEncoder = this._device.createCommandEncoder({label:"mainEncoder"});


        this.debugInfo.meshCount = this.meshes.length;
        this.debugInfo.meshDraws = 0;

        this.portalStencilReference = 0;

        this._renderMeshes(commandEncoder, this.deferredMeshes, this.deferredRenderDescriptor);
        this._renderMeshes(commandEncoder, this.forwardMeshes, this.forwardRenderDescriptor);
        this._renderLights(commandEncoder);
        // console.log(`Drew: ${drawn}/${this.meshes.length}`);
        
        let savedCamera = this._camera;
        for(let portal of this.portals){
            // if(!this._shouldCull(portal.portalMask)){
                this._renderPortalMask(commandEncoder, portal.portalMask, this.portalMaskRenderDescriptor);
                this._camera = portal.camera;
                this.portalStencilReference ++;

                this.portalDebugEffect.render(commandEncoder, this);

                // this._renderMeshes(commandEncoder, this.deferredMeshes, this.deferredRenderDescriptor);
                // this._renderMeshes(commandEncoder, this.forwardMeshes, this.forwardRenderDescriptor);
                // this._renderLights(commandEncoder);

            // }
            break;
        }
        this.portalClearEffect.render(commandEncoder, this);


        this._camera = savedCamera;


        this._renderEffects(commandEncoder);

        this._device.queue.submit([commandEncoder.finish()]);

        this.onAfterRender.trigger();

        // FPS calculation
        this._updatePerformanceStats();

        this._updateKeys();
        this._updateMouse();
    }
    _renderPortalMask(commandEncoder, maskMesh, renderPassDescriptor){
        // const renderPassDescriptor = this.deferredRenderDescriptor;
        const passEncoder = commandEncoder.beginRenderPass(renderPassDescriptor);

        this._bindSceneData(passEncoder);

        this._currentEncoderDetails.meshData = null;
        this._currentEncoderDetails.material = null;
        this._currentEncoderDetails.pipeline = null;

        passEncoder.setVertexBuffer(0, this.GPUBuffers['positions'].buffer);
        passEncoder.setIndexBuffer(this.GPUBuffers['indices'].buffer, 'uint16');

        this._renderMesh(maskMesh, passEncoder);

        passEncoder.end();
    }
}