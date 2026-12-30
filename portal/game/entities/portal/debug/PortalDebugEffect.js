class PortalDebugEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader ?? ShaderStore.shaders['defaultPortalDebugEffectShader']);

        this.renderDescriptor = {
            label:'PortalDebugRenderDescriptor',
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'clear',
                storeOp: 'store',
                // depthReadOnly: true,
            }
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

        this.destinationTexture = undefined;
        this.stencilTexture = undefined;
        this.stencilReference = 1;
    }

    setup(destinationTexture, stencilTexture){
        this.destinationTexture = destinationTexture;
        this.stencilTexture = stencilTexture;
        this._build();
    }
    _build(){
        this.renderDescriptor.colorAttachments[0].view = this.destinationTexture.view;
        this.renderDescriptor.depthStencilAttachment.view = this.stencilTexture.view;
        this._buildBindGroup();
    }

    // onRender(engine){
    //     super.onRender(engine);

    // }
    computeWithPass(passEncoder, engine, vertexIndex=0, alterPass=null, callOnRender=true){
        if(callOnRender){
            this.onRender(engine);
        }

        passEncoder.setPipeline(this._shader.pipeline);
        // if(globalBindGroup){
        //     passEncoder.setBindGroup(0, globalBindGroup);
        //     passEncoder.setBindGroup(1, this._bindGroup);
        // }else{
        //     passEncoder.setBindGroup(0, this._bindGroup);
        // }

        this.setBindGroups(passEncoder);

        passEncoder.setStencilReference(this.stencilReference);

        if(alterPass){
            alterPass(passEncoder);
        }
        if(vertexIndex > 0){
            passEncoder.draw(3, 1, 0, vertexIndex);
        }else{
            passEncoder.draw(3);
        }
    }
}