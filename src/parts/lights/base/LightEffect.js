class LightEffect extends Effect {
    constructor(name, engine, shader) {
        super(name, engine, shader);

        this.renderDescriptor = {
            label: 'LightEffectRenderDescriptor',
            colorAttachments: [
            { // renderView
                view: undefined,
                clearValue: [0.0, 0.0, 0.0, 1.0],
                loadOp: 'load',
                storeOp: 'store',
            }
            ],
            depthStencilAttachment: {
                view: undefined,
                depthReadOnly: true,
                stencilReadOnly: true,
            },
        };
        this.deferredBuffers = []
        this.deferredDepth = undefined;
        this.linearSampler = undefined;
    }
    set targetView(view){
        this.renderDescriptor.colorAttachments[0].view = view;
    }

    set stencilView(view){
        this.renderDescriptor.depthStencilAttachment.view = view;
    }

    setup(deferred0, deferred1, deferred2, deferredDepth){
        this.deferredBuffers = [deferred0, deferred1, deferred2];
        this.deferredDepth = deferredDepth;

        const device = this._engine.device;
        
        this.linearSampler = device.createSampler({
            magFilter: 'linear',
            minFilter: 'linear',
            mipmapFilter: 'linear',
        });
        this.addTextureViewBinding(0);
        this.addTextureSamplerBinding(1, this.linearSampler);

        this.addTextureViewBinding(2);
        this.addTextureSamplerBinding(3, this.linearSampler);

        this.addTextureViewBinding(4);
        this.addTextureSamplerBinding(5, this.linearSampler);

        this.addTextureViewBinding(6);
        // this.bindTextureSampler(7, this.linearSampler);
        this._build();
    }
        
    _build(){

        // console.log("Light setup with deferred targets", deferred0, deferred1, deferred2, deferredDepth);
        
        
        this.setTextureView(0, this.deferredBuffers[0].view);

        this.setTextureView(2, this.deferredBuffers[1].view);

        this.setTextureView(4, this.deferredBuffers[2].view);

        this.setTextureView(6, this.deferredDepth.depthView)
        // this.setTextureSampler(7, this.linearSampler);

        // console.log('renderDescriptor', this.renderDescriptor);

        
        this._buildBindGroup();
    }

    setBindGroups(passEncoder){
        passEncoder.setBindGroup(0, this._engine.sceneBindGroup);
        passEncoder.setBindGroup(1, this._bindGroup);
    }

    onRender(engine){
        super.onRender(engine);

        // const colorTexture = engine._context.getCurrentTexture();
        // this.renderDescriptor.colorAttachments[0].view = colorTexture.createView();

        // this.setTexture("deferredTarget0", 0, this.deferredRenderTargets[0]);
        // this.setTexture("deferredTarget1", 1, this.deferredRenderTargets[1]);
        // this.setTexture("deferredTarget2", 2, this.deferredRenderTargets[2]);
        // this.setTexture("deferredTargetD", 3, this.deferredRenderTargets[3]);
    }

    // onResize(engine){
    //     this.deferredRenderTargets[0].texture = this._engine.deferredRenderTargets[0].view
    //     this.deferredRenderTargets[1].texture = this._engine.deferredRenderTargets[1].view
    //     this.deferredRenderTargets[2].texture = this._engine.deferredRenderTargets[2].view
    //     this.deferredRenderTargets[3].texture = this._engine.deferredRenderTargets[3].depthView


    //     this.build();
    // }
}
